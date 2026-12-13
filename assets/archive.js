import { SNOW_PLACES, SNOW_STATIONS, snowPlace, snowStation } from './snow-places.js';
import { strictSum } from './snow-core.js';
import {
  $,
  api,
  shell,
  esc,
  inches as snow,
  query,
  today,
  lastPlace,
  banner,
  buttons as segment,
} from './ui.js';
const buttons = (_, items, key) => segment(items, key);
const setStatus = (label) => ($('archive-status').textContent = label);
const monthLabel = (p) =>
  new Date(p + '-15T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short' });
const getYear = () => Number(today().slice(0, 4));
const opts = (values, selected) =>
  values
    .map(
      ([v, label]) =>
        '<option value="' +
        esc(v) +
        '"' +
        (String(v) === String(selected) ? ' selected' : '') +
        '>' +
        esc(label) +
        '</option>',
    )
    .join('');
const placeOpts = (selected) =>
  opts(
    SNOW_PLACES.map((p) => [p.id, p.name + ' · ' + p.region]),
    selected,
  );
function csv(name, rows) {
  const content = rows
    .map((row) => row.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const archiveState = {
  source: 'model',
  place: (snowPlace(query.get('place')) || lastPlace()).id,
  station: (snowPlace(query.get('place')) || lastPlace()).station || 'beech',
  view: 'year',
  year: getYear(),
  month: Number(today().slice(5, 7)),
  date: today(),
  data: null,
  token: 0,
};
export function archive() {
  shell(
    banner(
      'Snowfall history',
      'Explore hourly snow, compare winters back to 1940, or look up a NOAA station measurement.',
    ) +
      `
 <div class="wrap foreground archive">
 <section class="panel pad">
 <div class="spread"><div class="seg" id="archive-source"></div><span id="archive-status" role="status" class="muted"></span></div>
 <div id="archive-fields" class="archive-controls"></div>
 <div id="archive-view" class="seg"></div>
 <p class="data-note" id="archive-note"></p>
 </section>
 <section class="panel pad" id="archive-result" aria-live="polite"></section>
 </div>`,
  );
  $('archive-source').addEventListener('click', (e) => {
    const v = e.target.closest('button')?.dataset.value;
    if (!v) return;
    archiveState.source = v;
    if (v === 'station' && archiveState.view === 'hourly') archiveState.view = 'year';
    if (v === 'model' && archiveState.year < 1940) archiveState.year = 1940;
    refreshArchive();
  });
  $('archive-view').addEventListener('click', (e) => {
    const v = e.target.closest('button')?.dataset.value;
    if (v) {
      archiveState.view = v;
      refreshArchive();
    }
  });
  $('archive-fields').addEventListener('change', (e) => {
    const { id, value } = e.target;
    const s = archiveState;
    if (id === 'a-place') {
      s.place = value;
      if (snowPlace(value).station) s.station = snowPlace(value).station;
    }
    if (id === 'a-station') s.station = value;
    if (id === 'a-year') s.year = Number(value);
    if (id === 'a-month') s.month = Number(value);
    if (id === 'a-date') {
      if (!value || !e.target.validity.valid) return;
      s.date = value;
      s.year = Number(value.slice(0, 4));
      s.month = Number(value.slice(5, 7));
    }
    refreshArchive();
  });
  $('archive-result').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'retry-archive') loadArchive();
    if (b.id === 'download-archive') downloadArchive();
    if (b.dataset.year) {
      archiveState.year = Number(b.dataset.year);
      archiveState.view = 'year';
      refreshArchive();
    }
    if (b.dataset.month) {
      archiveState.month = Number(b.dataset.month);
      archiveState.view = 'month';
      refreshArchive();
    }
    if (b.dataset.day && archiveState.source === 'model') {
      archiveState.date = b.dataset.day;
      archiveState.view = 'hourly';
      refreshArchive();
    }
  });
  refreshArchive();
}
function refreshArchive() {
  const s = archiveState,
    model = s.source === 'model';
  $('archive-source').innerHTML = buttons(
    'source',
    [
      ['model', 'Model estimates'],
      ['station', 'NOAA measurements'],
    ],
    s.source,
  );
  $('archive-view').innerHTML = buttons(
    'view',
    [
      ['year', 'Monthly totals'],
      ['month', 'Daily snowfall'],
      ...(model ? [['hourly', 'Hourly history']] : []),
      ['annual', 'All years'],
    ],
    s.view,
  );
  const years = Array.from({ length: getYear() - (model ? 1940 : 1800) + 1 }, (_, i) => getYear() - i);
  const field = (id, label, markup) =>
    '<div class="field"><label for="' + id + '">' + label + '</label>' + markup + '</div>';
  const select = (id, options) => '<select id="' + id + '">' + options + '</select>';
  let fields = model
    ? field('a-place', 'Model location', select('a-place', placeOpts(s.place)))
    : field(
        'a-station',
        'NOAA station',
        select(
          'a-station',
          opts(
            SNOW_STATIONS.map((p) => [p.id, p.name]),
            s.station,
          ),
        ),
      );
  if (s.view === 'hourly')
    fields += field(
      'a-date',
      'Date',
      '<input type="date" id="a-date" min="1940-01-01" max="' + today() + '" value="' + esc(s.date) + '">',
    );
  else if (s.view !== 'annual') {
    fields += field(
      'a-year',
      'Year',
      select(
        'a-year',
        opts(
          years.map((y) => [y, y]),
          s.year,
        ),
      ),
    );
    if (s.view === 'month')
      fields += field(
        'a-month',
        'Month',
        select(
          'a-month',
          opts(
            Array.from({ length: 12 }, (_, i) => [
              i + 1,
              monthLabel('2000-' + String(i + 1).padStart(2, '0')),
            ]),
            s.month,
          ),
        ),
      );
  }
  $('archive-fields').innerHTML = fields;
  $('archive-note').textContent = model
    ? 'Historical daily totals use ERA5 and may lag about nine days. Recent hourly dates use recent model estimates. Missing data is never counted as zero.'
    : 'NOAA daily SNOW records are station-specific. Missing and quality-flagged records are excluded. Trace snow is marked separately.';
  loadArchive();
}
async function loadArchive() {
  const s = archiveState,
    token = ++s.token;
  const params = new URLSearchParams({
    kind:
      s.source === 'station'
        ? 'station'
        : s.view === 'hourly'
          ? 'hourly'
          : s.view === 'annual'
            ? 'annual'
            : 'year',
    place: s.place,
    station: s.station,
    year: String(s.year),
    date: s.date,
  });
  $('archive-result').innerHTML =
    '<div class="empty">Loading ' +
    (s.source === 'station' ? 'NOAA station records' : 'historical model data') +
    '…</div>';
  setStatus('Loading archive');
  s.data = null;
  try {
    const d = await api('/api/snow-archive?' + params);
    if (token !== s.token) return;
    s.data = d;
  } catch (e) {
    if (token !== s.token) return;
    setStatus('Archive unavailable');
    $('archive-result').innerHTML =
      '<div class="notice error">' +
      'Archive unavailable for this period. Try another date or source.' +
      '</div><button class="btn" id="retry-archive" type="button">Retry</button>';
    return;
  }
  setStatus('Archive ready');
  renderArchive();
}
function archiveRows() {
  const s = archiveState,
    d = s.data;
  if (!d) return [];
  if (s.view === 'annual') {
    const map = new Map((d.years || []).map((r) => [r.period, r]));
    const first = s.source === 'model' ? 1940 : Number(d.first?.slice(0, 4) || s.year);
    const last =
      s.source === 'model'
        ? Number(d.through?.slice(0, 4) || getYear())
        : Number(d.last?.slice(0, 4) || getYear());
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
      const y = first + i,
        period = String(y);
      return {
        ...(map.get(period) || {
          period,
          inches: null,
          partialInches: null,
          available: 0,
          expected: (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000,
        }),
        label: period,
        action: 'year',
        key: period,
      };
    });
  }
  if (s.view === 'year') {
    const map = new Map((d.months || []).map((r) => [r.period, r]));
    return Array.from({ length: 12 }, (_, i) => {
      const period = s.year + '-' + String(i + 1).padStart(2, '0');
      return {
        ...(map.get(period) || {
          period,
          inches: null,
          partialInches: null,
          available: 0,
          expected: new Date(Date.UTC(s.year, i + 1, 0)).getUTCDate(),
        }),
        label: monthLabel(period),
        action: 'month',
        key: i + 1,
      };
    });
  }
  if (s.view === 'month') {
    const prefix = s.year + '-' + String(s.month).padStart(2, '0');
    const map = new Map((d.days || []).map((r) => [r.date, r]));
    return Array.from({ length: new Date(Date.UTC(s.year, s.month, 0)).getUTCDate() }, (_, i) => {
      const date = prefix + '-' + String(i + 1).padStart(2, '0');
      return {
        ...(map.get(date) || { date, inches: null }),
        label: String(i + 1),
        action: s.source === 'model' && date <= today() ? 'day' : null,
        key: date,
      };
    });
  }
  return (d.hours || []).map((r) => ({
    ...r,
    label: new Date(r.end * 1000).toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      timeZoneName: 'short',
    }),
    key: r.end,
  }));
}
function renderArchive() {
  const s = archiveState,
    d = s.data,
    rows = archiveRows(),
    place = s.source === 'station' ? snowStation(s.station) : snowPlace(s.place);
  const coverage = rows.filter((r) => Number.isFinite(r.inches)).length;
  const max = Math.max(0.1, ...rows.map((r) => r.inches ?? r.partialInches ?? 0));
  const fullTotal = s.view === 'hourly' && s.date === today() ? null : strictSum(rows.map((r) => r.inches));
  const title =
    s.view === 'annual'
      ? 'Annual snowfall'
      : s.view === 'year'
        ? s.year + ' monthly snowfall'
        : s.view === 'month'
          ? monthLabel(s.year + '-' + String(s.month).padStart(2, '0')) + ' ' + s.year + ' daily snowfall'
          : s.date + ' hourly snowfall';
  const rowLabel = (r) =>
    r.action
      ? '<button type="button" data-' +
        r.action +
        '="' +
        esc(r.key) +
        '" title="Explore ' +
        esc(r.label) +
        '">' +
        esc(r.label) +
        '</button>'
      : esc(r.label);
  const partial = (r) => !Number.isFinite(r.inches) && Number.isFinite(r.partialInches);
  const cell = (r) =>
    partial(r) ? snow(r.partialInches) + ' partial' : snow(r.inches) + (r.trace ? ' trace' : '');
  const detailRows = rows.map((r) => [
    rowLabel(r),
    r.expected !== undefined
      ? esc(r.available + ' / ' + r.expected + ' days')
      : Number.isFinite(r.inches)
        ? r.trace
          ? 'Trace reported'
          : 'Available'
        : 'Unavailable',
    cell(r),
  ]);
  const chart = rows.length
    ? '<div class="archive-chart" aria-label="Snowfall chart">' +
      rows
        .map(
          (r) =>
            '<div class="bar-row"><span>' +
            rowLabel(r) +
            '</span><div class="bar-track"><i class="' +
            (partial(r) ? 'incomplete' : '') +
            '" style="width:' +
            Math.min(100, ((r.inches ?? r.partialInches ?? 0) / max) * 100) +
            '%;' +
            (r.inches === null && !partial(r) ? 'visibility:hidden' : '') +
            '"></i></div><span class="bar-value">' +
            cell(r) +
            '</span></div>',
        )
        .join('') +
      '</div>'
    : '<div class="empty">No records in this period.</div>';
  $('archive-result').innerHTML =
    '<div class="archive-summary"><div><div class="eyebrow">' +
    esc(d.source) +
    '</div><h2>' +
    esc(place.name) +
    ' · ' +
    esc(title) +
    '</h2><p class="muted">' +
    esc(
      d.first
        ? 'Valid snow records from ' + d.first + ' to ' + d.last
        : d.through
          ? 'Archive through ' + d.through
          : 'Hourly interval ends in Eastern time.',
    ) +
    (s.source === 'station' ? ' · Measured at this station.' : '') +
    '</p></div><div>' +
    (s.view === 'annual'
      ? '<div class="archive-total">' + coverage + '</div><small>Complete years shown</small>'
      : '<div class="archive-total">' +
        snow(fullTotal) +
        '</div><small>' +
        (Number.isFinite(fullTotal) ? 'Complete displayed period' : 'Incomplete period · no full total') +
        '</small>') +
    '</div></div>' +
    chart +
    '<p class="data-note">' +
    coverage +
    ' of ' +
    rows.length +
    ' intervals complete. Striped bars show sums for available days only. Select a year, month or modeled day for more detail.</p><details class="details-table"><summary>View snowfall data table</summary>' +
    table(['Period', 'Coverage', 'Snowfall'], detailRows) +
    '</details><div class="actions"><button class="btn" id="download-archive" type="button">Download CSV</button>' +
    (s.source === 'station'
      ? '<a class="btn link"  href="' + esc(place.url) + '">NOAA station record ↗</a>'
      : '') +
    '</div>';
}
function downloadArchive() {
  const s = archiveState,
    rows = archiveRows();
  csv('skinc-' + s.source + '-' + (s.source === 'station' ? s.station : s.place) + '-' + s.view + '.csv', [
    [
      'period',
      'complete_snowfall_inches',
      'partial_snowfall_inches',
      'available_days',
      'expected_days',
      'trace',
      'source',
    ],
    ...rows.map((r) => [
      r.period || r.date || (r.end ? new Date(r.end * 1000).toISOString() : r.label),
      r.inches,
      r.partialInches,
      r.available,
      r.expected,
      r.trace ?? '',
      s.data.source,
    ]),
  ]);
}
function table(headers, rows) {
  return (
    '<div class="table-scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + row.map((cell) => '<td>' + cell + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>'
  );
}
