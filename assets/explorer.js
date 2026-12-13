import { clusterSnowPoints } from './snow-map.js';
import { SNOW_PLACES } from './snow-places.js';
import { $, api, buttons, esc, feet, icon, inches, placeUrl, stamp } from './ui.js';

export function explorer() {
  return `<section id="snow-map" class="section">
 <div class="spread map-head"><h2>Snow across North Carolina</h2>
 <div class="map-options"><div class="seg" id="mode" role="group" aria-label="Snowfall source">${buttons(
   [
     ['future', 'Forecast'],
     ['past', 'Past snow'],
   ],
   'future',
 )}</div>
 <select id="period" aria-label="Snowfall period"></select>
 <select id="region" aria-label="Region"><option value="all">All regions</option><option>Mountains</option><option>Piedmont</option><option>Coastal Plain</option><option>Coast</option><option value="resorts">Ski resorts</option><option value="peaks">Peaks & towns</option></select></div></div>
 <div class="panel explore">
 <div class="geo"><div class="map-area"><div id="state-map" role="region" aria-label="Interactive North Carolina snowfall map"></div>
 <button id="reset" title="Fit locations" aria-label="Fit to locations" class="map-action">${icon('fit')}</button></div>
 <div class="map-note"><span><i></i> Snow</span><span><i></i> Dry</span><span><i></i> No data</span><span>Groups show the highest total</span></div></div>
 <div class="rank"><label class="searchbox">${icon('search')}<input type="search" id="filter" aria-label="Filter map locations" placeholder="Filter locations"></label>
 <div class="spread rank-head"><span id="scope"></span><span id="range"></span></div>
 <div id="rank-list"></div></div>
 </div>
 <div class="below"><span id="map-note">Loading snow totals…</span><button id="refresh">${icon('reload', 15)} Refresh</button></div>
 </section>`;
}
const ranges = {
  future: { h24: 'Next 24h', h72: 'Next 72h', h168: 'Next 7 days' },
  past: { h1: 'Last hour', h24: 'Last 24h', h72: 'Last 3 days', h168: 'Last 7 days' },
};
export function initExplorer(selected, initial = 'all') {
  let mode = 'future',
    period = 'h72',
    region = initial,
    term = '',
    data,
    byId = new Map(),
    map,
    markers;
  $('region').value = region;
  const amount = (p) => byId.get(p.id)?.[mode]?.[period] ?? null;
  function rows() {
    return SNOW_PLACES.filter(
      (p) =>
        (region === 'all' ||
          p.region === region ||
          (region === 'resorts' && p.type === 'resort') ||
          (region === 'peaks' && p.region === 'Mountains' && p.type !== 'resort')) &&
        [p.name, p.region, p.town].join(' ').toLowerCase().includes(term),
    ).sort((a, b) => (amount(b) ?? -1) - (amount(a) ?? -1) || a.name.localeCompare(b.name));
  }
  function links(list) {
    return list
      .map(
        (p) => `<a class="rank-row" href="${placeUrl(p)}">
 <div>${p.name}<small>${p.type === 'resort' ? 'Ski resort' : p.region} · ${feet(p)}</small></div><b class="${amount(p) > 0 ? 'snowy' : ''}">${inches(amount(p))}</b>${icon('right', 14)}</a>`,
      )
      .join('');
  }
  function fit() {
    const list = rows();
    if (!map || !list.length) return;
    map.closePopup();
    const all = region === 'all' && !term;
    map.fitBounds(
      all
        ? [
            [33.79, -84.4],
            [36.62, -75.39],
          ]
        : list.map((r) => [r.lat, r.lon]),
      { padding: [all ? 22 : 35, 42], maxZoom: 11, animate: false },
    );
  }
  function points() {
    if (!map || !markers) return;
    markers.clearLayers();
    const locs = rows().map((p) => ({
      ...p,
      ...map.project([p.lat, p.lon]),
      value: amount(p),
      selected: p.id === selected.id,
    }));
    const groups = clusterSnowPoints(locs, map.getSize().x < 460 ? 71 : 78);
    // Place names only where the text clears the markers and map controls.
    const size = map.getSize();
    const point = (g) => map.latLngToContainerPoint([g.anchor.lat, g.anchor.lon]);
    const boxes = groups.map((g) => {
      const { x, y } = point(g);
      const w = g.max > 0 ? 34 : 14;
      return [x - w, y - 16, x + w, y + 16];
    });
    boxes.push([0, 0, 55, 94], [size.x - 57, 0, size.x, 56]);
    const baseZoom = map.getZoom();
    for (const g of groups) {
      const { x, y } = point(g);
      if ((size.x < 475 && baseZoom < 8) || (baseZoom < 7.8 && g.max <= 0 && g.members.length > 1)) continue;
      const label = g.anchor.name;
      const w = label.length * 3.5 + 8;
      for (const pos of [28, -28]) {
        const box = [x - w, y + pos - 9, x + w, y + pos + 9];
        if (box[0] < 2 || box[1] < 2 || box[2] > size.x - 2 || box[3] > size.y - 2) continue;
        if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
        boxes.push(box);
        L.marker([g.anchor.lat, g.anchor.lon], {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: 'geo-label',
            iconSize: [w * 2, 18],
            iconAnchor: [w, 9 - pos],
            html: esc(label),
          }),
        }).addTo(markers);
        break;
      }
    }
    for (const group of groups) {
      const p = group.anchor,
        n = group.members.length,
        wet = group.max > 0,
        missing = group.max === null;
      const label = wet ? inches(group.max) : n > 1 ? n : '';
      const type = wet ? 'wet' : missing ? 'missing' : 'zero';
      const size = wet ? [66, 28] : [24, 24];
      const title =
        (n > 1 ? n + ' locations · highest ' + p.name : p.name) +
        ' · ' +
        (group.max === null ? 'Unavailable' : inches(group.max).replace('&lt;', '<'));
      const marker = L.marker([p.lat, p.lon], {
        title,
        alt: title,
        icon: L.divIcon({
          className: 'point',
          iconSize: size,
          html: `<span class="pin ${type} ${n > 1 ? 'many' : ''}">${n > 1 && wet ? '<small>MAX</small>' : ''}${label}</span>`,
        }),
      }).addTo(markers);
      marker.bindPopup(
        () => {
          const content = document.createElement('div');
          content.className = 'map-popup';
          content.innerHTML = `<strong>${ranges[mode][period]} · ${mode === 'future' ? 'Forecast' : 'Estimate'}</strong>${links(group.members)}${n > 1 ? '<button class="link">Zoom in</button>' : ''}`;
          if (n > 1)
            content.querySelector('button').onclick = () => {
              map.closePopup();
              map.fitBounds(
                group.members.map((m) => [m.lat, m.lon]),
                { padding: [50, 55], maxZoom: 13 },
              );
            };
          return content;
        },
        { maxHeight: 148, autoPanPadding: [16, 16], minWidth: 205, maxWidth: 265 },
      );
    }
  }
  function render(refit = false) {
    const list = rows(),
      known = list.filter((x) => Number.isFinite(amount(x)));
    $('scope').textContent = list.length + ' locations';
    $('range').textContent = ranges[mode][period];
    $('rank-list').innerHTML = links(list) || '<div class="empty">No matching locations</div>';
    if (refit) $('rank-list').scrollTop = 0;
    $('map-note').textContent = data
      ? `${mode === 'future' ? 'Forecast from' : 'Model estimates through'} ${stamp(data.asOf)} · ${known.length} of ${list.length} locations available`
      : data === null
        ? 'Snow data unavailable. Try refreshing.'
        : 'Loading snow totals…';
    if (refit) fit();
    points();
  }
  function controls() {
    for (const b of $('mode').children) b.setAttribute('aria-pressed', String(b.dataset.value === mode));
    if (!ranges[mode][period]) period = 'h72';
    $('period').innerHTML = Object.entries(ranges[mode])
      .map(([key, label]) => `<option value="${key}" ${period === key ? 'selected' : ''}>${label}</option>`)
      .join('');
  }
  $('reset').onclick = fit;
  $('mode').onclick = (e) => {
    const key = e.target.closest('button')?.dataset.value;
    if (key) {
      mode = key;
      controls();
      render();
    }
  };
  $('period').onchange = (e) => {
    period = e.target.value;
    render();
  };
  $('region').onchange = (e) => {
    region = e.target.value;
    render(true);
  };
  $('filter').oninput = (e) => {
    term = e.target.value.toLowerCase().trim();
    render(true);
  };
  controls();
  if (window.L) {
    map = L.map('state-map', {
      scrollWheelZoom: false,
      zoomSnap: 0.1,
      zoomDelta: 1,
      minZoom: 4,
      maxZoom: 13,
      attributionControl: false,
    });
    markers = L.layerGroup().addTo(map);
    fit();
    map.on('zoomend', points);
    map.on('resize', fit);
    Promise.all([api('/assets/carolina.json'), api('/assets/trails/bounds.json')])
      .then(([geo, bounds]) => {
        L.imageOverlay('/assets/trails/nc.webp', bounds.nc, { opacity: 0.66 }).addTo(map);
        L.geoJSON(geo.outline, {
          interactive: false,
          style: { color: '#7194b5', weight: 1.4, fillColor: '#cadeec', fillOpacity: 0.16 },
        }).addTo(map);
        L.geoJSON(geo.counties, {
          interactive: false,
          style: { color: '#fff', opacity: 0.58, weight: 0.95 },
        }).addTo(map);
      })
      .catch(() => {
        $('state-map').insertAdjacentHTML('beforeend', '<small>State outline unavailable</small>');
      });
  } else {
    $('state-map').innerHTML = '<div class="empty">Use the list to explore locations.</div>';
    $('reset').hidden = true;
  }
  render();
  return {
    setData(grid) {
      data = grid;
      byId = new Map((grid?.items || []).map((row) => [row.id, row]));
      render();
    },
  };
}
