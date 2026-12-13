import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESORTS } from '../assets/data.js';
import { parseAssociation } from '../functions/api/resorts.js';
import { parseGHCN } from '../functions/api/observations.js';
import { onRequestGet } from '../functions/api/forecast.js';

const json = (file) =>
  JSON.parse(readFileSync(new URL('../assets/trails/' + file + '.json', import.meta.url)));
test('Each resort has local runs and lifts inside the shaded terrain layer', () => {
  const bounds = json('bounds');
  for (const resort of RESORTS) {
    const { features } = json(resort.id);
    const [[south, west], [north, east]] = bounds[resort.id];
    const inside = ([lat, lon]) => lat >= south && lat <= north && lon >= west && lon <= east;
    assert.ok(inside([resort.lat, resort.lon]), resort.name);
    assert.ok(features.some((f) => f.kind === 'run') && features.some((f) => f.kind === 'lift'));
    assert.ok(features.every((f) => f.coords.length >= 2 && f.coords.every(inside)));
    assert.equal(
      readFileSync(new URL('../assets/trails/' + resort.id + '.webp', import.meta.url)).toString(
        'ascii',
        8,
        12,
      ),
      'WEBP',
    );
  }
});
test('Reject unknown points before requesting weather', async () => {
  const response = await onRequestGet({
    request: new Request('https://skincnow.com/api/forecast?place=missing'),
  });
  assert.equal(response.status, 400);
});
test('Single location forecasts use the selected point even outside the ski region', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).searchParams.get('latitude'), '33.916');
    return Response.json({ daily: { time: ['2026-12-13'], snowfall_sum: [0] } });
  });
  const response = await onRequestGet({
    request: new Request('https://skincnow.com/api/forecast?place=oak-island'),
  });
  const data = await response.json();
  assert.deepEqual(
    data.items.map((x) => x.id),
    ['oak-island'],
  );
});
test('Truncated NOAA daily data cannot produce a complete zero month', () => {
  const [month] = parseGHCN('USC00310645202501SNOW    0   ');
  assert.equal(month.complete, false);
  assert.equal(month.observedDays, 1);
});
test('Resort details require dated reports, including legitimate zero counts', (t) => {
  t.mock.method(Date, 'now', () => Date.UTC(2026, 11, 13, 16));
  const report = (date) =>
    parseAssociation(`<h3>Sugar Mountain Resort</h3><p>This Resort is Currently: Open</p><p>Snowmaking in Progress: No</p>
 <p>Average Base: <strong>8&#8243; &#8211; 14&#8243;</strong><br/> Number of Slopes Open: 7<br/> Number of Lifts Open: 0</p>
 <div>Updated: ${date} at 7:00 am</div>`).sugar;
  const recent = report('December 13, 2026');
  assert.equal(recent.base, '8″–14″');
  assert.equal(recent.slopes, 7);
  assert.equal(recent.lifts, 0);
  const old = report('December 8, 2026');
  assert.equal(old.status, null);
  assert.equal(old.slopes, null);
});
