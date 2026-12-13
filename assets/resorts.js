import { RESORTS, getResort, getStation } from './data.js';
import {
  $,
  api,
  banner,
  esc,
  feet,
  icon,
  inches,
  lastPlace,
  num,
  query,
  resortUrl,
  shell,
  today,
} from './ui.js';
import { explorer, initExplorer } from './explorer.js';
import { strictSum } from './snow-core.js';
import { sky } from './weather.js';
const source = 'https://www.goskinc.com/snow-reports/';
const external = (url, text) =>
  `<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${text} ${icon('out', 15)}</a>`;
const status = (r) =>
  r?.status
    ? `<span class="report-status ${r.status}">${r.status === 'open' ? 'Open' : 'Closed'}</span>`
    : '<span class="muted">Unverified</span>';
const cell = (desc, value) => `<div><span>${desc}</span><b>${value}</b></div>`;
export function resortList() {
  shell(`${banner('Ski resorts', 'Compare conditions and snowfall at five North Carolina ski areas.')}
 <div class="wrap foreground">
 <section class="panel resort-list"><div class="spread"><h2>Mountain conditions</h2><a class="link" href="${source}">Ski area reports ${icon('out', 15)}</a></div>
 <div class="resort-row colhead"><div>Resort</div><span>Status</span><span>Temp.</span><span>Past 24h</span><span>Next 72h</span><span>Season*</span></div>
 <div id="resort-rows"></div><p class="hint" id="resort-note"></p></section>${explorer()}</div>`);
  const map = initExplorer(lastPlace(), 'resorts');
  let reports = {},
    grid,
    temps = [],
    seasons = [],
    pending = 0;
  function render() {
    $('resort-rows').innerHTML = RESORTS.map((r) => {
      const row = grid?.items?.find((i) => i.id === r.id),
        temp = temps.find((i) => i.id === r.id)?.forecast?.current,
        report = reports[r.id];
      return `<a class="resort-row" href="${resortUrl(r)}"><div><b>${r.name}</b><small>${r.region} · ${feet(r)}</small></div><span data-label="Status">${status(report)}</span>
 <span data-label="Now">${temp ? sky(temp.weather_code, temp.is_day === 0) : ''}${num(temp?.temperature_2m, '°F')}</span>
 <span data-label="Past 24h">${inches(row?.past.h24)}</span><span data-label="Next 72h" class="snowy">${inches(row?.future.h72)}</span>
 <span data-label="Season*">${inches(seasons.find((i) => i.id === r.id)?.season)}</span>${icon('right')}</a>`;
    }).join('');
    $('resort-note').textContent =
      (pending ? 'Updating… ' : '') +
      '* Modeled natural snowfall, October–April. A dash indicates missing data. Check resort reports for operations and snowmaking.';
  }
  async function refresh() {
    if (pending) return;
    const resources = {
      resorts: (v) => (reports = v?.reports || {}),
      'snow-grid': (v) => {
        grid = v;
        map.setData(v);
      },
      forecast: (v) => (temps = v?.items || []),
      'snow-totals': (v) => (seasons = v?.items || []),
    };
    pending = Object.keys(resources).length;
    $('refresh').disabled = true;
    render();
    await Promise.all(
      Object.entries(resources).map(async ([key, apply]) => {
        try {
          apply(await api('/api/' + key));
        } catch {
          apply(null);
        } finally {
          pending--;
          render();
        }
      }),
    );
    $('refresh').disabled = false;
  }

  refresh();
}
export function resortConditions(r) {
  return `<section id="conditions" class="section"><div class="spread"><h2>Resort conditions</h2><a class="link" href="${r.site}">Resort website ${icon('out', 15)}</a></div>
 <div class="panel pad"><div id="operations">Checking the ski area report…</div>
 <div class="actions">${external(r.report, 'Official report')}${external(r.webcam, 'Webcams')}${external('https://drivenc.gov/', 'Road conditions')}</div></div>
 <div class="panel pad sources"><div class="spread"><h3>Season snowfall</h3><a class="link" href="/snowfall/?place=${r.id}">Snow history ${icon('arrow', 15)}</a></div>
 <div id="snow-sources"><div id="listing">Checking the season listing…</div><div id="observed">Checking station records…</div></div></div></section>`;
}
export function showConditions(r) {
  api('/api/resorts')
    .then((d) => d.reports?.[r.id])
    .catch(() => null)
    .then((report) => {
      $('operations').innerHTML = report?.status
        ? `<div class="recent">${cell('Ski area', status(report))}${cell('Slopes open', num(report.slopes))}${cell('Lifts open', num(report.lifts))}${cell('Base depth', esc(report.base) || '—')}${cell('Snowmaking', esc(report.snowmaking) || '—')}</div>
 <p class="hint"><a href="${source}">NC Ski Areas Association</a> · ${esc(report.updatedLabel)} ET</p>`
        : '<h3>Check the mountain before you go</h3><p>No current association report. Check the official report for lifts, slopes and snowmaking.</p>';
    });
  api('/api/listings')
    .then((d) => d.listings?.[r.id])
    .catch(() => null)
    .then((list) => {
      $('listing').innerHTML =
        `<b>${list ? esc(list.seasonSnow) + (list.trace ? '' : '″') : '—'}</b><strong>SkiSoutheast listing</strong><p>${list ? 'Third-party season total. Check the resort for its official figure.' : 'No season total available from this source.'}</p>`;
    });
  const station = getStation(r.station);
  (station ? api('/api/observations?station=' + station.id).catch(() => null) : Promise.resolve(null)).then(
    (obs) => {
      const current = today().slice(0, 7),
        sy = +current.slice(0, 4) - (+current.slice(5) < 10 ? 1 : 0);
      const months = [10, 11, 12, 1, 2, 3, 4]
        .map((m) => (m >= 10 ? sy : sy + 1) + '-' + String(m).padStart(2, '0'))
        .filter((m) => m < current);
      const sum = strictSum(
        months.map((m) => obs?.months?.find((row) => row.month === m && row.complete)?.snowfallIn),
      );
      $('observed').innerHTML =
        `<b>${inches(sum)}</b><strong>NOAA · complete months</strong><p>${station ? esc(station.name) + '. ' + (sum === null ? 'Incomplete station coverage.' : 'October through ' + months.at(-1) + '.') : 'No nearby station assigned.'}</p>`;
    },
  );
}
export function trailPage() {
  const r = getResort(query.get('place')) || getResort(lastPlace().id) || RESORTS[0];
  shell(`${banner('Trail maps', 'Explore ski runs and lifts, then check the mountain’s official map for changes.')}
 <div class="wrap foreground"><div class="panel pad">
 <div class="resort-tabs">${RESORTS.map((a) => `<a href="?place=${a.id}" ${a.id === r.id ? 'aria-current="page"' : ''}>${a.name}</a>`).join('')}</div>${trailSection(r, true)}</div></div>`);
  showTrails(r);
}
export function trailSection(r, standalone = false) {
  return `<section id="trail-map" class="section">
 <div class="spread"><h2>${standalone ? r.name : 'Trail map'}</h2><div class="actions">${standalone ? `<a href="${resortUrl(r)}" class="link">Conditions ${icon('arrow', 16)}</a>` : ''}${external(r.map, 'Official map')}</div></div>
 <div class="panel trail-panel"><div class="trail-tools"><div class="key"><span>Easy</span><span>Intermediate</span><span>Advanced</span><span>Expert</span><span>Lift</span></div>
 <select aria-label="Highlight a trail or lift" id="run"><option value="">All trails & lifts</option></select></div>
 <div class="map-area"><div id="terrain" role="region" aria-label="${r.name} ski runs and lifts"></div><button class="map-action" aria-label="Fit all trails" title="Fit all trails" id="reset-map">${icon('fit')}</button></div></div>
 <p class="hint">Community map · Select a line to identify it. Check the official map for open trails and current difficulty ratings. <a href="/methodology/#maps">Map sources</a></p>
 <p class="credits"><a href="https://openskidata.org/">OpenSkiData</a> / <a href="https://openskimap.org/">OpenSkiMap.org</a>, <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> (<a href="https://opendatacommons.org/licenses/odbl/">ODbL</a>), Skimap.org, Who’s On First, © Mapterhorn · Terrain from AWS Terrain Tiles</p>
 </section>`;
}
export async function showTrails(r) {
  try {
    const [data, bounds] = await Promise.all([
      api('/assets/trails/' + r.id + '.json'),
      api('/assets/trails/bounds.json'),
    ]);
    const map = L.map('terrain', {
      scrollWheelZoom: false,
      attributionControl: false,
      zoomSnap: 0.1,
      minZoom: 12,
      maxZoom: 19,
      maxBounds: bounds[r.id],
    });
    L.imageOverlay('/assets/trails/' + r.id + '.webp', bounds[r.id]).addTo(map);
    const runs = data.features;
    const all = L.latLngBounds(runs.flatMap((f) => f.coords));
    const colors = {
      easy: '#079968',
      novice: '#079968',
      intermediate: '#156af2',
      advanced: '#13223d',
      expert: '#783c92',
    };
    const group = (f) =>
      f.kind === 'lift'
        ? 'Lift'
        : f.difficulty === 'novice'
          ? 'Easy'
          : f.difficulty?.replace(/^./, (c) => c.toUpperCase()) || 'Unrated';
    const name = (f) =>
      f.name || (f.kind === 'lift' ? f.type?.replaceAll('_', ' ') || 'Unnamed lift' : 'Unnamed run');
    const choices = new Map();
    const layers = runs.map((f, i) => {
      const lift = f.kind === 'lift',
        weight = lift ? 3 : 5;
      const line = L.polyline(f.coords, {
        weight,
        color: lift ? '#e7770d' : colors[f.difficulty] || '#748298',
        dashArray: lift ? '6 6' : null,
        smoothFactor: 0.2,
      });
      const edge = L.polyline(f.coords, {
        weight: weight + 3,
        color: 'white',
        opacity: 0.93,
        interactive: false,
        smoothFactor: 0.2,
      }).addTo(map);
      const id = f.name ? f.kind + ':' + f.name : String(i);
      const label = name(f) + ' · ' + group(f);
      choices.set(id, label);
      line.addTo(map).bindTooltip(esc(label), { sticky: true });
      line.on('click', () => choose(id));
      return { id, line, edge, weight, f };
    });
    $('run').innerHTML += [...choices]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([id, label]) => `<option value="${esc(id)}">${esc(label)}</option>`)
      .join('');

    // Use the projected line tangent and a collision check so lettering follows
    // the run. Keep the short segments unlabeled until the user zooms in.
    const names = L.layerGroup().addTo(map);
    function labelLines() {
      names.clearLayers();
      const rect = map.getSize(),
        seen = new Set(),
        boxes = [];
      const selected = $('run').value;
      const project = (p) => map.latLngToContainerPoint(p);
      const candidates = layers
        .filter(({ f, id }) => f.name && (!selected || id === selected))
        .map(({ f, id }) => {
          const pts = f.coords.map(project);
          const lengths = [0];
          for (let j = 1; j < pts.length; j++) lengths.push(lengths[j - 1] + pts[j - 1].distanceTo(pts[j]));
          const length = lengths.at(-1);
          function sample(t) {
            let j = 1;
            while (j + 1 < lengths.length && lengths[j] < t) j++;
            const frac = (t - lengths[j - 1]) / Math.max(0.01, lengths[j] - lengths[j - 1]);
            return pts[j - 1].add(pts[j].subtract(pts[j - 1]).multiplyBy(frac));
          }
          return { f, id, length, sample };
        })
        .sort((a, b) => b.length - a.length);
      for (const { f, id, length, sample } of candidates) {
        const width = f.name.length * 6.6 + 8;
        if (seen.has(id) || length < width * 1.16) continue;
        for (const fraction of [0.5, 0.32, 0.68]) {
          const t = fraction * length;
          if (t < width / 2 || length - t < width / 2) continue;
          const start = sample(t - width / 2),
            end = sample(t + width / 2);
          if (start.distanceTo(end) < width * 0.93) continue;
          let angle = Math.atan2(end.y - start.y, end.x - start.x);
          if (Math.abs(angle) > Math.PI / 2) angle += Math.PI;
          const center = sample(t).add(L.point(12 * Math.sin(angle), -12 * Math.cos(angle)));
          const halfW = (width * Math.abs(Math.cos(angle))) / 2 + 9,
            halfH = (width * Math.abs(Math.sin(angle))) / 2 + 9;
          const box = L.bounds(center.subtract([halfW, halfH]), center.add([halfW, halfH]));
          if (
            box.min.x < 4 ||
            box.min.y < 4 ||
            box.max.x > rect.x - 4 ||
            box.max.y > rect.y - 4 ||
            boxes.some((b) => b.intersects(box))
          )
            continue;
          boxes.push(box);
          seen.add(id);
          L.marker(map.containerPointToLatLng(center), {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: 'trail-label',
              iconSize: [width, 16],
              html: `<span style="transform:rotate(${angle}rad)">${esc(f.name)}</span>`,
            }),
          }).addTo(names);
          break;
        }
      }
    }
    map.on('moveend', labelLines);
    function choose(id) {
      $('run').value = id;
      const selected = L.latLngBounds([]);
      for (const { line, edge, weight, id: key } of layers) {
        const active = key === id;
        line.setStyle({ opacity: !id || active ? 1 : 0.27, weight: weight + (active ? 2 : 0) });
        edge.setStyle({ opacity: !id || active ? 0.94 : 0.3, weight: weight + (active ? 6 : 3) });
        if (active) {
          edge.bringToFront();
          line.bringToFront();
          selected.extend(line.getBounds());
        }
      }
      map.fitBounds(id ? selected : all, { padding: [42, 38], maxZoom: 18, animate: false });
      labelLines();
    }
    $('run').onchange = (e) => choose(e.target.value);
    $('reset-map').onclick = () => choose('');
    choose('');
    map.on('resize', () => choose($('run').value));
  } catch {
    $('terrain').innerHTML = '<div class="empty">Trail view unavailable. Open the official map above.</div>';
    $('run').disabled = true;
    $('reset-map').hidden = true;
  }
}
