import { SNOW_PLACES, snowPlace } from './snow-places.js';
import { localDate } from './snow-core.js';
export const $ = (id) => document.getElementById(id);
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const inches = (n) =>
  Number.isFinite(n) ? (n > 0 && n < 0.05 ? '&lt;0.1″' : n.toFixed(1) + '″') : '—';
export const num = (n, u = '') => (Number.isFinite(n) ? Math.round(n) + u : '—');
export const feet = (p) => Math.round(p.elevation * 3.28084).toLocaleString('en-US') + ' ft';
export const today = () => localDate(Math.floor(Date.now() / 1000));
export const date = (t, options) =>
  new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', ...options });
export const stamp = (t) =>
  date(t * 1000, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
export const query = new URLSearchParams(location.search);
export const route = location.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
export async function api(url, timeout = 26000) {
  const c = new AbortController(),
    timer = setTimeout(() => c.abort(), timeout);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw Error('Data unavailable');
    const d = await r.json();
    if (d.error) throw Error('Data unavailable');
    return d;
  } finally {
    clearTimeout(timer);
  }
}
const paths = {
  search: 'M21 21l-5.4-5.4 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  star: 'M12 2l3.05 6.55 7.1.92-5.23 5 .99 7.13L12 18.12 5.87 21.6l1.1-7.13-5.1-5 7.05-.92z',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  wind: 'M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-2-5M5 16h9a3 3 0 1 1-3 3',
  down: 'M5 9l7 7 7-7',
  right: 'M9 5l7 7-7 7',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  out: 'M5 19 19 5M6 5h13v13',
  snow: 'M12 2v20M3.34 7l17.32 10M20.66 7 3.34 17M9 3l3 3 3-3M9 21l3-3 3 3M3 10.2l4-1-1-4M18 18.8l-1-4 4-1M3 13.8l4 1-1 4M18 5.2l-1 4 4 1',
  peak: 'M1 20 10 4l5 9 3-5 5 12H1Zm5-9 3 2 2-2 3 1',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zm7-3v17m6-14v17',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 2v6m10-6v6M3 11h18',
  menu: 'M3 7h18M3 12h18M3 17h18',
  x: 'M5 5l14 14M5 19 19 5',
  reload: 'M20 11a8 8 0 1 0-1 5M20 4v7h-7',
  fit: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  water: 'M12 2c-4 6-7 9-7 13a7 7 0 0 0 14 0c0-4-3-7-7-13z',
  camera: 'M2 6h13v12H2zM15 10l7-4v12l-7-4z',
  chart: 'M4 20V9m8 11V4m8 16v-7',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
};
export const icon = (name, size = 18) =>
  `<svg class="icon i-${name}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
export const buttons = (items, chosen) =>
  items
    .map(
      ([v, label]) =>
        `<button type="button" data-value="${esc(v)}" aria-pressed="${v === chosen}">${label}</button>`,
    )
    .join('');
const logo = `<a class="brand" aria-label="SkiNC home" href="/"><svg viewBox="0 0 56 37" aria-hidden="true" fill="currentColor"><path d="M0 35 21 1l9 15-5 8-4-8-11 19zm17 0L35 6l20 29H43l-8-14-8 14z"/><path fill="#78d7ff" d="m30 35 5-8 5 8z"/></svg><span>Ski<b>NC</b></span></a>`;
const nav = [
  ['/', 'Forecast'],
  ['/#snow-map', 'Snow map'],
  ['/models/', 'Models'],
  ['/mountains/', 'Resorts'],
  ['/trail-maps/', 'Trail maps'],
  ['/snowfall/', 'History'],
];
const storage = {
  get(key) {
    try {
      return localStorage.getItem('skiNC:' + key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('skiNC:' + key, value);
    } catch {}
  },
};
const saved = new Set((storage.get('saved') || '').split(',').filter((id) => snowPlace(id)));
export const lastPlace = () => snowPlace(storage.get('last')) || snowPlace('beech');
export function remember(id) {
  if (snowPlace(id)) storage.set('last', id);
}
export const placeUrl = (p) => '/?place=' + p.id;
export const resortUrl = (p) => '/resorts/' + p.slug + '/';
export function star(p) {
  return `<button class="save icon-button" data-save="${p.id}" aria-pressed="${saved.has(p.id)}" aria-label="${saved.has(p.id) ? 'Remove from favorites' : 'Add to favorites'} · ${p.name}">${icon('star', 20)}</button>`;
}
export function shell(content) {
  const active = route.startsWith('/resorts/') ? '/mountains' : route;
  const links = nav
    .map(
      ([url, label]) =>
        `<a href="${url}" ${(url.replace(/\/$/, '') || '/') === active ? 'aria-current="page"' : ''}>${label}</a>`,
    )
    .join('');
  $('app').innerHTML = `<a href="#main" class="skip">Skip to content</a>
 <header><div class="wrap header-inner">${logo}
 <nav id="primary" aria-label="Main">${links}</nav>
 <div class="tools"><button class="lookup" data-find aria-label="Search locations">${icon('search', 19)}<span>Search locations</span><kbd>/</kbd></button>
 <button class="icon-button" id="favorites" aria-label="Favorite locations" title="Favorites">${icon('star', 21)}</button>
 <button class="icon-button" id="menu" aria-label="Menu" aria-controls="primary" aria-expanded="false">${icon('menu', 23)}</button></div></div></header>
 <main id="main">${content}</main>
 <footer><div class="wrap footer-inner"><div>${logo}<p>North Carolina snow & ski conditions</p></div><div class="foot-links"><a href="/methodology/">Data sources</a><a href="https://drivenc.gov/">DriveNC ${icon('out', 14)}</a><a href="https://www.nps.gov/blri/planyourvisit/roadclosures.htm">Parkway closures ${icon('out', 14)}</a></div></div>
 <div class="wrap fine">© ${today().slice(0, 4)} SkiNC <span>Weather by <a href="https://open-meteo.com/">Open-Meteo</a> · Station data by <a href="https://www.ncei.noaa.gov/">NOAA</a></span></div></footer>
 <dialog id="finder" aria-labelledby="finder-title"><div class="spread"><h2 id="finder-title">Search locations</h2><button class="icon-button" aria-label="Close" data-close>${icon('x', 22)}</button></div>
 <label class="searchbox">${icon('search')}<input type="search" id="search-all" autocomplete="off" placeholder="Search a town, peak or ski resort" aria-label="Search a town, peak or ski resort"></label>
 <div id="results"></div></dialog>`;
  const dialog = $('finder'),
    field = $('search-all'),
    menu = $('menu');
  let onlySaved = false;
  function search() {
    const term = field.value.trim().toLowerCase();
    const matches = SNOW_PLACES.filter(
      (p) =>
        (!onlySaved || saved.has(p.id)) &&
        [p.name, p.region, p.town, p.type].join(' ').toLowerCase().includes(term),
    );
    matches.sort((a, b) => Number(saved.has(b.id)) - Number(saved.has(a.id)));
    $('results').innerHTML =
      matches
        .map(
          (p) =>
            `<div class="result"><a href="${placeUrl(p)}">${icon(p.type === 'town' ? 'pin' : 'peak', 21)}<span>${p.name}<small>${p.type === 'resort' ? 'Ski resort' : p.region} · ${feet(p)}</small></span></a>${star(p)}</div>`,
        )
        .join('') ||
      (onlySaved && !saved.size
        ? '<div class="empty">Star a location to keep it here.<br><button class="btn" data-find>Browse all locations</button></div>'
        : '<div class="empty">No matching locations</div>');
  }
  function closeMenu() {
    menu.setAttribute('aria-expanded', 'false');
    $('primary').classList.remove('show');
  }
  function find(favs = false) {
    closeMenu();
    onlySaved = favs;
    field.value = '';
    $('finder-title').textContent = favs ? 'Favorites' : 'Search locations';
    search();
    if (!dialog.open) dialog.showModal();
    field.focus();
    $('results').scrollTop = 0;
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
    if (
      e.key === '/' &&
      !dialog.open &&
      !e.metaKey &&
      !e.ctrlKey &&
      !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)
    ) {
      e.preventDefault();
      find();
    }
  });
  field.oninput = search;
  field.onkeydown = (e) => {
    if (e.key === 'Enter') $('results').querySelector('a')?.click();
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('#menu')) {
      menu.setAttribute('aria-expanded', String($('primary').classList.toggle('show')));
      return;
    }
    closeMenu();
    if (e.target.closest('[data-find]')) find();
    if (e.target.closest('#favorites')) find(true);
    if (e.target.closest('[data-close]')) dialog.close();
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dialog.close();
    }
    const b = e.target.closest('[data-save]');
    if (!b) return;
    const id = b.dataset.save;
    saved.has(id) ? saved.delete(id) : saved.add(id);
    storage.set('saved', [...saved].join(','));
    for (const btn of document.querySelectorAll(`[data-save="${id}"]`)) {
      btn.setAttribute('aria-pressed', String(saved.has(id)));
      btn.setAttribute(
        'aria-label',
        (saved.has(id) ? 'Remove from favorites' : 'Add to favorites') + ' · ' + snowPlace(id).name,
      );
    }
    if (dialog.open && onlySaved) search();
  });
}
export const banner = (title, desc) =>
  `<div class="banner"><div class="wrap"><h1>${title}</h1><p>${desc}</p></div></div>`;
export function snowMode(max) {
  const layer = document.querySelector('.flakes');
  if (!layer) return;
  const level = max >= 6 ? 2 : max >= 3 ? 1 : 0;
  if (Number(layer.dataset.level || 0) === level) return;
  layer.dataset.level = level;
  layer.innerHTML = Array.from(
    { length: level * 50 },
    (_, i) =>
      `<i style="left:${(i * 37.3) % 100}%;animation-duration:${5 + (i % 7)}s;animation-delay:-${(i * 6.11) % 13}s"></i>`,
  ).join('');
}
