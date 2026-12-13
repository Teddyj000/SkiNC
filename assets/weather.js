// Open-Meteo WMO weather codes. The day tiles are calendar-day forecasts in Eastern time.
import { date, today } from './ui.js';
const codes = {
  0: ['sun', 'Clear'],
  1: ['sun', 'Mostly clear'],
  2: ['part', 'Partly cloudy'],
  3: ['cloud', 'Overcast'],
  45: ['fog', 'Fog'],
  48: ['fog', 'Rime fog'],
  51: ['rain', 'Light drizzle'],
  53: ['rain', 'Drizzle'],
  55: ['rain', 'Heavy drizzle'],
  56: ['sleet', 'Freezing drizzle'],
  57: ['sleet', 'Freezing drizzle'],
  61: ['rain', 'Light rain'],
  63: ['rain', 'Rain'],
  65: ['rain', 'Heavy rain'],
  66: ['sleet', 'Freezing rain'],
  67: ['sleet', 'Freezing rain'],
  71: ['snow', 'Light snow'],
  73: ['snow', 'Snow'],
  75: ['snow', 'Heavy snow'],
  77: ['snow', 'Snow grains'],
  80: ['showers', 'Light showers'],
  81: ['showers', 'Showers'],
  82: ['rain', 'Heavy showers'],
  85: ['snow', 'Snow showers'],
  86: ['snow', 'Heavy snow showers'],
  95: ['storm', 'Thunderstorms'],
  96: ['storm', 'Hail & thunder'],
  99: ['storm', 'Heavy hail & thunder'],
};
export const condition = (code) => codes[code]?.[1] || '';
let serial = 0;
export function sky(code, night = false) {
  let [kind, label] = codes[code] || [];
  if (!kind) return '<span class="sky unknown" aria-hidden="true">—</span>';
  const id = 'sky' + serial++;
  const sun = night
    ? '<path d="M20 6a17 17 0 1 0 17 23A18 18 0 0 1 20 6" fill="#ffe9a8"/>'
    : `<g stroke="#ffb122" stroke-width="3" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 22 22)" d="M22 2v4"/>`).join('')}</g><circle cx="22" cy="22" r="13" fill="url(#${id}s)"/>`;
  const cloud = `<path d="M15 42a11.5 11.5 0 0 1-.2-23 16 16 0 0 1 31.1 2.2A10.5 10.5 0 1 1 49 42Z" fill="url(#${id}c)"/>`;
  const snow = (x) =>
    `<path transform="translate(${x} ${x === 31 ? 55 : 50})" d="M0-4v8M-3.5-2l7 4m-7 0 7-4" stroke="#2a99f3" stroke-linecap="round" stroke-width="2.2"/>`;
  const wet = ['rain', 'showers', 'sleet'].includes(kind);
  return `<svg class="sky" viewBox="0 0 64 64" role="img" aria-label="${label}">
 <defs><linearGradient id="${id}c" x1=".4" x2=".65" y2="1"><stop stop-color="#f4fbff"/><stop offset="1" stop-color="#9bb6d5"/></linearGradient><linearGradient id="${id}s" x2=".4" y2="1"><stop stop-color="#ffdf55"/><stop offset="1" stop-color="#ff9918"/></linearGradient></defs>
 ${kind === 'sun' ? `<g transform="translate(3 3) scale(1.32)">${sun}</g>` : ''}
 ${['part', 'showers'].includes(kind) ? `<g transform="translate(0 ${kind === 'part' ? 3 : 0}) scale(.89)">${sun}</g>` : ''}
 ${kind === 'cloud' ? `<g transform="translate(18 1) scale(.71)" style="filter:brightness(.85)">${cloud}</g>` : ''}
 ${kind !== 'sun' ? `<g transform="translate(0 ${['cloud', 'part'].includes(kind) ? 9 : 0})">${cloud}</g>` : ''}
 ${wet ? `<path d="m19 47-4 8m16-8-5 12m17-12-4 8" stroke="#309af9" stroke-width="3.6" stroke-linecap="round"/>` : ''}
 ${kind === 'snow' ? [16, 31, 46].map(snow).join('') : kind === 'sleet' ? snow(50) : ''}
 ${kind === 'fog' ? '<path d="M7 48h42M17 55h39" stroke="#91acc1" stroke-width="4" stroke-linecap="round"/>' : ''}
 ${kind === 'storm' ? '<path fill="#ffb000" d="M32 33h11L33 45h8L22 62l6-14h-7z"/>' : ''}</svg>`;
}
export function week(forecast) {
  const d = forecast?.daily;
  const start = Date.parse(today() + 'T12:00:00Z');
  const factor = { cm: 1 / 2.54, inch: 1, in: 1 }[forecast?.daily_units?.snowfall_sum];
  return Array.from({ length: 7 }, (_, j) => {
    const day = start + j * 86400000,
      iso = new Date(day).toISOString().slice(0, 10);
    const i = d?.time?.indexOf(iso) ?? -1;
    const n = (key) => d?.[key]?.[i];
    const snow = n('snowfall_sum');
    return {
      iso,
      label: j ? date(day, { weekday: 'short' }) : 'Today',
      date: date(day, { month: 'short', day: 'numeric' }),
      code: n('weather_code'),
      high: n('temperature_2m_max'),
      low: n('temperature_2m_min'),
      wind: n('wind_speed_10m_max'),
      rain: n('rain_sum'),
      chance: n('precipitation_probability_max'),
      snow: Number.isFinite(snow) && snow >= 0 && factor ? snow * factor : null,
    };
  });
}
