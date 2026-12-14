// Selected-location request shared by Pages Functions and the browser fallback.
import { hourlySnow, sumSnowHours } from './snow-totals.js';
import { forecastHours, groupForecast, storms, localDate } from './snow-core.js';
const H = 3600;
export const POINT_URL = 'https://api.open-meteo.com/v1/forecast';
export function pointParams(place) {
  return {
    latitude: String(place.lat), longitude: String(place.lon), elevation: String(place.elevation),
    timezone: 'America/New_York', timeformat: 'unixtime',
    temperature_unit: 'fahrenheit', wind_speed_unit: 'mph',
    past_days: '8', forecast_days: '8',
    current: 'temperature_2m,weather_code,wind_speed_10m,is_day',
    daily: 'snowfall_sum,temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,rain_sum,wind_speed_10m_max',
    hourly: 'snowfall'
  };
}
export function pointResponse(place, data, now = Date.now()) {
  if (!data || Array.isArray(data) || data.error) throw Error('Invalid point weather response');
  const asOf = Math.floor(now / 3600000) * H;
  const offset = data.utc_offset_seconds;
  const { hourly, hourly_units, ...weather } = data;
  const daily = data.daily;
  const times = Array.isArray(daily?.time) ? daily.time.map(t => {
    if (typeof t === 'string') return t.slice(0, 10);
    if (!Number.isFinite(t)) return '';
    return Number.isFinite(offset)
      ? new Date((t + offset) * 1000).toISOString().slice(0, 10)
      : localDate(t);
  }) : [];
  const forecast = { ...weather, daily: { ...daily, time: times } };
  const map = hourlySnow(data);
  const pastHours = forecastHours(map, asOf - 168 * H, 168);
  const nextHours = forecastHours(map, asOf, 168);
  const row = {
    id: place.id,
    past: { h1: sumSnowHours(map, asOf - H, asOf), h24: sumSnowHours(map, asOf - 24 * H, asOf), h72: sumSnowHours(map, asOf - 72 * H, asOf), h168: sumSnowHours(map, asOf - 168 * H, asOf) },
    future: { h24: sumSnowHours(map, asOf, asOf + 24 * H), h72: sumSnowHours(map, asOf, asOf + 72 * H), h168: sumSnowHours(map, asOf, asOf + 168 * H) },
    pastHours, nextHours, days: groupForecast(nextHours), storms: storms(nextHours)
  };
  const fetchedAt = new Date(now).toISOString();
  const grid = { source: 'Open-Meteo recent hourly weather models and forecast', asOf, fetchedAt, partial: true, items: [row] };
  const result = { source: 'Open-Meteo', fetchedAt, forecast, grid };
  const quality = pointQuality(result, place.id, localDate(asOf));
  if (quality === 0) throw Error('No usable point weather data');
  return { ...result, partial: quality !== 9 };
}
export function pointQuality(data, id, day) {
  if (!data || !Number.isFinite(Date.parse(data.fetchedAt))) return 0;
  const forecast = data.forecast;
  const row = data.grid?.items?.find(x => x.id === id);
  let quality = Number(Number.isFinite(forecast?.current?.temperature_2m));
  const i = forecast?.daily?.time?.indexOf(day) ?? -1;
  if (i >= 0 && Number.isFinite(forecast.daily.temperature_2m_max?.[i])) quality++;
  if (row && Number.isFinite(data.grid.asOf)) {
    quality += ['h1','h24','h72','h168'].filter(k => Number.isFinite(row.past?.[k])).length;
    quality += ['h24','h72','h168'].filter(k => Number.isFinite(row.future?.[k])).length;
  }
  return quality;
}
export async function selectedWeather(place, request, day) {
  let first;
  try {
    first = await request('/api/point-weather?place=' + encodeURIComponent(place.id), 10000);
    if (pointQuality(first, place.id, day) === 9) return first;
  } catch {}
  try {
    const raw = await request(POINT_URL + '?' + new URLSearchParams(pointParams(place)), 14000);
    const direct = pointResponse(place, raw);
    if (pointQuality(direct, place.id, day) >= pointQuality(first, place.id, day)) return direct;
  } catch {}
  if (pointQuality(first, place.id, day)) return first;
  throw Error('Selected location weather unavailable');
}
