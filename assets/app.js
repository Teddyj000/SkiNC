import { getResort, LOCATIONS } from './data.js';
import { snowPlace } from './snow-places.js';
import {
  $,
  api,
  banner,
  buttons,
  date,
  esc,
  feet,
  icon,
  inches,
  lastPlace,
  num,
  query,
  remember,
  resortUrl,
  route,
  shell,
  snowMode,
  stamp,
  star,
  today,
} from './ui.js';
import { sky, week, condition } from './weather.js';
import { explorer, initExplorer } from './explorer.js';
import {
  resortConditions,
  showConditions,
  trailSection,
  showTrails,
  resortList,
  trailPage,
} from './resorts.js';
const detail = route.startsWith('/resorts/') ? getResort(route.split('/')[2]) : null;
const selected = snowPlace(detail?.id || query.get('place')) || lastPlace();
const p = selected;
const state = {
  view:
    location.hash === '#past-snow'
      ? 'past'
      : ['hourly', 'past'].includes(query.get('view'))
        ? query.get('view')
        : 'daily',
  day: -1,
  grid: null,
  forecast: null,
  season: null,
  errors: new Set(),
  loading: false,
};
function hero() {
  return `<section class="vista"><div class="flakes" aria-hidden="true"></div><div class="wrap hero">
 <div class="spotline">${icon('pin', 16)} North Carolina <i></i> ${feet(p)} elevation</div>
 <div class="titleline"><h1><button data-find title="Switch location" aria-label="${p.name}, switch location">${p.name} ${icon('down', 30)}</button></h1>${star(p)}</div>
 <div id="current" aria-live="polite"></div>
 <div class="hero-base"><div class="totals" id="totals"></div>
 <div class="quick">${p.slug ? `<a class="ghost" href="/trail-maps/?place=${p.id}">${icon('map')} Trail map</a> <a class="white" href="${detail ? '#conditions' : resortUrl(p)}">${detail ? 'Conditions' : 'Resort details'} ${icon('arrow')}</a>` : `<a class="white" href="/snowfall/?place=${p.id}">Snow history ${icon('arrow')}</a>`}</div></div></div></section>`;
}
function summary() {
  const c = state.forecast?.current;
  const weather = Number.isFinite(c?.temperature_2m);
  $('current').innerHTML = weather
    ? `${sky(c.weather_code, c.is_day === 0)}<span class="temperature">${num(c.temperature_2m)}°<small>F</small></span><span class="conditions">${condition(c.weather_code)}</span><span class="wind">${icon('wind', 22)} ${num(c.wind_speed_10m, ' mph')}</span>`
    : `<span class="weather-state">${state.errors.has('weather') ? 'Current weather unavailable' : 'Checking the weather…'}</span>`;
  const grid = state.point;
  const totals = [
    ['Last 24h', grid?.past?.h24],
    ['Next 24h', grid?.future?.h24],
    ['Next 72h', grid?.future?.h72],
    ['This season', state.season?.inches],
  ];
  $('totals').innerHTML = totals
    .map(
      ([tag, val], i) =>
        `<div title="${i === 0 ? 'Recent model estimate' : i === 3 ? 'Estimated snowfall · Oct–Apr' : 'Rolling snowfall forecast'}"><span>${tag}</span><strong>${inches(val)}</strong></div>`,
    )
    .join('');
}
function forecastPanel() {
  return `<section class="panel forecast" id="weather">
 <div class="forecast-head spread"><div class="heading"><h2 id="forecast-title">7-day forecast</h2><span class="when" id="updated"></span></div>
 <div class="seg" id="view" role="group" aria-label="Forecast view">${buttons(
   [
     ['daily', 'Daily'],
     ['hourly', 'Hourly'],
     ['past', 'Past snow'],
   ],
   state.view,
 )}</div></div>
 <div id="load-state" role="status"></div><div id="outlook"></div>
 <div id="events"></div>
 </section>`;
}
function daily() {
  const days = week(state.forecast);
  // Use a full local day of hourly snow if the daily provider is missing.
  for (const day of days) {
    const window = state.point?.days?.find((d) => d.date === day.iso);
    if (day.snow === null && window?.hours >= 23 && day.iso > today()) day.snow = window.inches;
  }
  const choose = days[state.day];
  const unit = (v) => (Number.isFinite(v) ? (v / 25.4).toFixed(2) + '″' : '—');
  return `<div class="days">${days
    .map(
      (
        d,
        i,
      ) => `<button class="day ${i === 0 ? 'today' : ''}" data-day="${i}" aria-expanded="${i === state.day}" title="${d.date} · ${condition(d.code)} · More details">
 <span class="dayname">${d.label}<small>${d.date}</small></span>
 ${sky(d.code)}
 <span class="temps">${num(d.high, '°')} <small>${num(d.low, '°')}</small></span>
 <span class="accum ${d.snow > 0 ? 'positive' : ''}">${icon('snow', 16)} ${inches(d.snow)}</span>
 </button>`,
    )
    .join('')}</div>
 ${choose ? `<div class="more-day"><strong>${choose.date} · ${condition(choose.code) || 'No weather data'}</strong><span>${icon('water')} ${num(choose.chance, '%')} precip. chance</span><span>Rain ${unit(choose.rain)}</span><span>${icon('wind')} ${num(choose.wind, ' mph')} peak wind</span><button class="icon-button" data-day="-1" aria-label="Close day details">${icon('x')}</button></div>` : ''}`;
}
function hourChart(rows, past = false) {
  if (!rows?.length)
    return `<div class="empty">${state.loading ? 'Loading hourly snow…' : 'Hourly snow unavailable'}</div>`;
  const max = Math.max(0.1, ...rows.map((h) => h.inches || 0));
  const time = (t) => date(t * 1000, { hour: 'numeric', timeZoneName: 'short' });
  return `<div class="chart-scroll" tabindex="0" aria-label="Hourly snowfall"><div class="hours ${past ? 'past' : ''}">${rows.map((h) => `<div title="Hour ending ${stamp(h.end)}"><b>${inches(h.inches)}</b><div><i style="height:${Number.isFinite(h.inches) ? Math.max(2, (h.inches / max) * 100) : 0}%"></i></div><span>${time(h.end).split(' ').slice(0, 2).join(' ')}</span></div>`).join('')}</div></div>
 <div class="hint">${past ? 'Recent estimates' : 'Forecast'} · Snow per hour ending at the time shown, Eastern time.</div>`;
}
function pastView() {
  const past = state.point?.past;
  return `<div class="recent">${[
    ['Last hour', past?.h1],
    ['Last 24h', past?.h24],
    ['Last 3 days', past?.h72],
    ['Last 7 days', past?.h168],
    [state.season?.seasonLabel || 'Season', state.season?.inches],
  ]
    .map(([t, n]) => `<div><span>${t}</span><b>${inches(n)}</b></div>`)
    .join('')}</div>${hourChart(state.point?.pastHours?.slice(-24), true)}`;
}
function outlook() {
  const s = state,
    d = s.point,
    past = s.view === 'past',
    hourly = s.view === 'hourly';
  $('forecast-title').textContent = past ? 'Recent snowfall' : hourly ? 'Next 24 hours' : '7-day forecast';
  const updated = s.view === 'daily' ? Date.parse(s.weatherTime) / 1000 : s.grid?.asOf;
  $('updated').innerHTML = Number.isFinite(updated)
    ? `<i></i> Updated ${date(updated * 1000, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short', ...(date(updated * 1000, { day: 'numeric' }) !== today().slice(-2).replace(/^0/, '') ? { month: 'short', day: 'numeric' } : {}) })}`
    : '';
  $('load-state').innerHTML = s.errors.size
    ? `<div class="notice">${[...s.errors].join(', ')} unavailable. ${s.forecast || s.grid ? 'Check the update time for saved values.' : ''} <button data-retry>Retry</button></div>`
    : '';
  for (const b of $('view').children) b.setAttribute('aria-pressed', String(b.dataset.value === s.view));
  const left = $('outlook').querySelector('.chart-scroll')?.scrollLeft || 0;
  $('outlook').innerHTML = past ? pastView() : hourly ? hourChart(d?.nextHours?.slice(0, 24)) : daily();
  const info = $('outlook').querySelector('.more-day');
  if (info && matchMedia('(max-width:760px)').matches)
    $('outlook').querySelector('[aria-expanded="true"]')?.after(info);
  if (left && $('outlook').querySelector('.chart-scroll'))
    $('outlook').querySelector('.chart-scroll').scrollLeft = left;
  const events = d?.storms || [];
  $('events').innerHTML = past
    ? `<div class="event-line">Model estimates · Season runs October through April <a href="/snowfall/?place=${p.id}">History ${icon('arrow', 16)}</a></div>`
    : `<div class="event-line"><span>${icon('snow', 18)} <strong>Next 7 days</strong> ${inches(d?.future?.h168)} forecast</span>
 ${events.length ? `<button id="storms" aria-expanded="${!!s.expanded}">${events.length} snow event${events.length === 1 ? '' : 's'} ${icon('down', 16)}</button>` : `<a href="/snowfall/?place=${p.id}">Snow history ${icon('arrow', 16)}</a>`}</div>
 ${events.length && s.expanded ? `<div class="storm-list">${events.map((event) => `<div><span>${stamp(event.start)} – ${stamp(event.end)} ${event.partial ? '(partial)' : ''}</span><b>${inches(event.inches)}</b></div>`).join('')}<small>Events include up to six dry hours between periods of snow.</small></div>` : ''}`;
}
function forecastPage() {
  if (!detail) remember(p.id);
  shell(`${hero()}<div class="wrap foreground">${forecastPanel()}
 <div class="below"><span>Natural snow estimates · Daily totals use calendar days. Rolling totals <span id="cutoff">use the last full hour</span>.</span><a href="/methodology/">Data sources ${icon('out', 13)}</a></div>
 ${detail ? resortConditions(p) + trailSection(p) : explorer()}
 </div>`);
  summary();
  outlook();
  const map = detail ? null : initExplorer(p);
  if (detail) {
    showConditions(p);
    showTrails(p);
  }
  $('weather').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-retry')) {
      refresh();
      return;
    }
    if (b.dataset.value) {
      state.view = b.dataset.value;
      state.day = -1;
    }
    const priorDay = state.day;
    if (b.dataset.day) state.day = +b.dataset.day === state.day ? -1 : +b.dataset.day;
    if (b.id === 'storms') state.expanded = !state.expanded;
    outlook();
    if (b.dataset.day)
      document
        .querySelector(`[data-day="${state.day < 0 ? priorDay : state.day}"]`)
        ?.focus({ preventScroll: true });
    if (b.id === 'storms') $('storms')?.focus({ preventScroll: true });
  };
  if ($('refresh')) $('refresh').onclick = refresh;
  async function refresh() {
    if (state.loading) return;
    state.loading = true;
    if ($('refresh')) $('refresh').disabled = true;
    const part = async (label, load) => {
      try {
        await load();
        state.errors.delete(label);
      } catch {
        state.errors.add(label);
      }
      summary();
      outlook();
    };
    await Promise.all([
      part('weather', async () => {
        const data = await localWeather(p);
        if (!data.forecast?.daily?.time?.includes(today())) throw Error('Weather unavailable');
        state.forecast = data.forecast;
        state.weatherTime = data.fetchedAt;
        if (!Number.isFinite(data.forecast?.current?.temperature_2m))
          throw Error('Missing current conditions');
      }),
      part('snow totals', async () => {
        const grid = await api('/api/snow-grid');
        if (!Number.isFinite(grid.asOf) || !grid.items?.length) throw Error('Incomplete data');
        state.grid = grid;
        state.point = grid.items.find((row) => row.id === p.id);
        $('cutoff').textContent = 'use ' + stamp(grid.asOf);
        map?.setData(grid);
        snowMode(Math.max(0, ...grid.items.map((row) => row.future?.h72 || 0)));
        if (!state.point || !Number.isFinite(state.point.future?.h72)) throw Error('Missing location');
      }),
      part('season total', async () => {
        const data = await api('/api/snow-archive?kind=season&place=' + p.id);
        if (!Number.isFinite(data.inches)) throw Error('Incomplete season');
        state.season = data;
      }),
    ]);
    state.loading = false;
    if ($('refresh')) $('refresh').disabled = false;
    if (!state.grid) map?.setData(null);
    outlook();
  }
  refresh();
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 600000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() / 1000 - (state.grid?.asOf || 0) > 3600) refresh();
  });
}
async function localWeather(place) {
  try {
    const mountain = LOCATIONS.some((x) => x.id === place.id);
    const data = await api('/api/forecast' + (mountain ? '' : '?place=' + place.id));
    const item = data.items?.find((x) => x.id === place.id);
    if (!item) throw Error('Incomplete weather');
    return { ...item, fetchedAt: data.fetchedAt };
  } catch {
    const qs = new URLSearchParams({
      latitude: place.lat,
      longitude: place.lon,
      elevation: place.elevation,
      timezone: 'America/New_York',
      temperature_unit: 'fahrenheit',
      wind_speed_unit: 'mph',
      forecast_days: '7',
      current: 'temperature_2m,weather_code,wind_speed_10m,is_day',
      daily:
        'snowfall_sum,temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,rain_sum,wind_speed_10m_max',
    });
    const forecast = await api('https://api.open-meteo.com/v1/forecast?' + qs);
    return { forecast, fetchedAt: new Date().toISOString() };
  }
}
if (route === '/' || route === '/snow-dashboard' || detail) forecastPage();
else if (route === '/mountains') resortList();
else if (route === '/trail-maps') trailPage();
else if (route === '/snowfall') {
  const { archive } = await import('./archive.js');
  archive();
} else if (route === '/methodology') {
  const { methodology } = await import('./methodology.js');
  methodology();
} else shell(banner('Page not found', '<a href="/">Back to the forecast →</a>'));
const anchor =
  {
    '#location-detail': 'weather',
    '#past-snow': 'weather',
    '#mountain-forecast': 'snow-map',
    '#mountain-map': 'snow-map',
  }[location.hash] || location.hash.slice(1);
if (anchor) requestAnimationFrame(() => $(anchor)?.scrollIntoView());
