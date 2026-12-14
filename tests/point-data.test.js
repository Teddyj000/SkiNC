import test from 'node:test';
import assert from 'node:assert/strict';
import { pointParams, pointResponse, pointQuality, selectedWeather } from '../assets/point-data.js';
import { onRequestGet } from '../functions/api/point-weather.js';
import { snowPlace } from '../assets/snow-places.js';
const place = snowPlace('beech'), H = 3600;
const now = Date.parse('2026-12-13T21:16:00Z');
const hour = Math.floor(now / 3600000) * H;
const times = Array.from({ length: 337 }, (_, i) => hour + (i - 168) * H);
const data = () => ({
  utc_offset_seconds: -18000,
  current: { temperature_2m: 15 },
  daily: { time: [Date.parse('2026-12-13T05:00:00Z') / 1000], temperature_2m_max: [22], snowfall_sum: [0] },
  daily_units: { snowfall_sum: 'cm' },
  hourly_units: { snowfall: 'cm' },
  hourly: { time: times, snowfall: times.map(() => 0) }
});
test('point response preserves Eastern dates, complete zero snowfall, and actual source times', () => {
  const result = pointResponse(place, data(), now);
  assert.equal(result.forecast.daily.time[0], '2026-12-13');
  assert.equal(result.grid.items[0].past.h168, 0);
  assert.equal(result.grid.items[0].future.h168, 0);
  assert.equal(result.partial, false);
  assert.equal(pointQuality(result, place.id, '2026-12-13'), 9);
  assert.equal(pointParams(place).latitude, String(place.lat));
  assert.equal(pointParams(place).past_days, '8');
});
test('missing hours stay missing without destroying the available current forecast', () => {
  const raw = data();
  raw.hourly.snowfall[169] = null;
  const result = pointResponse(place, raw, now);
  assert.equal(result.grid.items[0].future.h24, null);
  assert.equal(result.grid.items[0].past.h24, 0);
  assert.equal(result.forecast.current.temperature_2m, 15);
  assert.equal(result.partial, true);
});
test('selected weather uses one point and falls back to a direct request if Pages is down', async t => {
  t.mock.method(Date, 'now', () => now);
  const calls = [];
  const result = await selectedWeather(place, async url => {
    calls.push(url);
    if (url.startsWith('/')) throw Error('Pages unavailable');
    return data();
  }, '2026-12-13');
  assert.equal(calls[0], '/api/point-weather?place=beech');
  assert.equal(new URL(calls[1]).searchParams.get('latitude'), String(place.lat));
  assert.equal(result.grid.items[0].future.h72, 0);
});
test('complete selected response skips direct provider fallback', async () => {
  const response = pointResponse(place, data(), now);
  let count = 0;
  await selectedWeather(place, async () => { count++; return response; }, '2026-12-13');
  assert.equal(count, 1);
});
test('failed direct fallback does not discard available server data', async () => {
  const raw = data(); raw.hourly.snowfall[169] = null;
  const response = pointResponse(place, raw, now);
  const result = await selectedWeather(place, async url => {
    if (url.startsWith('/')) return response;
    throw Error('provider unavailable');
  }, '2026-12-13');
  assert.equal(result.forecast.current.temperature_2m, 15);
  assert.equal(result.grid.items[0].future.h24, null);
});
test('unknown place returns 400 before contacting provider', async () => {
  const resp = await onRequestGet({ request: new Request('https://skincnow.com/api/point-weather?place=unknown') });
  assert.equal(resp.status, 400);
});
test('point endpoint retrieves just the requested location', async t => {
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).searchParams.get('latitude'), String(place.lat));
    return Response.json(data());
  });
  const resp = await onRequestGet({ request: new Request('https://skincnow.com/api/point-weather?place=beech') });
  assert.equal(resp.status, 200);
  const result = await resp.json();
  assert.equal(result.forecast.current.temperature_2m, 15);
  assert.equal(result.grid.items.length, 1);
});
