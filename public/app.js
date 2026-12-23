const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const percent = value => value === null ? '—' : (value * 100).toFixed(2) + '%';
const ms = value => value === null ? '—' : number.format(value) + ' ms';
const dateLabel = value => new Date(value + 'T00:00:00Z').toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC'
});
const rangeLabel = (from, to) => `${dateLabel(from)} – ${dateLabel(to)}`;
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function card(label, value, note) {
  const node = element('div', undefined, 'card');
  node.append(element('p', label, 'card-label'), element('p', value, 'card-value'));
  if (note) node.append(element('p', note, 'card-note'));
  return node;
}
function renderBrief(brief) {
  const w = brief.windows;
  $('window-label').textContent = `Latest 7 days: ${rangeLabel(w.recentStart, w.end)} · Baseline: ${rangeLabel(w.baselineStart, w.baselineEnd)}`;
  const alert = brief.alerts[0];
  const cards = $('cards');
  cards.replaceChildren();
  if (alert) {
    cards.append(
      card('Service needing attention', alert.service, alert.reasons.join(' + ') + ' increased'),
      card('Error rate · latest 7 days', percent(alert.current.errorRate), 'Baseline ' + percent(alert.baseline.errorRate)),
      card('Median daily p95 · latest 7 days', ms(alert.current.medianDailyP95), 'Baseline ' + ms(alert.baseline.medianDailyP95))
    );
    const extra = alert.extraErrors > 0 ?
      `${number.format(Math.round(alert.extraErrors))} extra errors versus baseline at current traffic. ` : '';
    $('evidence').textContent = `Investigate ${alert.service}. ${extra}Review recent errors and changes. Coverage ${alert.current.days}/7 recent and ${alert.baseline.days}/7 baseline days.`;
    if (brief.alerts.length > 1) $('evidence').textContent += ` ${brief.alerts.length - 1} other service(s) flagged.`;
  } else {
    if (brief.eligible === 0) {
      cards.append(card('Service needing attention', 'Not enough data'));
      $('evidence').textContent = 'Choose an end date with more history.';
    } else {
      cards.append(card('Service needing attention', 'No service flagged'));
      $('evidence').textContent = brief.eligible < brief.total
        ? `No alert among ${brief.eligible} of ${brief.total} evaluated services.`
        : 'No evaluated service met the alert thresholds.';
    }
  }
  $('unevaluated').textContent = 'Unable to evaluate: ' + (brief.unevaluated.join(', ') || 'none') + '.';
}
const svgNS = 'http://www.w3.org/2000/svg';
function sparkline(points, key, label, format) {
  const wrapper = element('div', undefined, 'spark-row');
  wrapper.append(element('span', label, 'spark-label'));
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 26');
  svg.setAttribute('role', 'img');
  const values = points.map(point => point[key]).filter(value => value !== null);
  const first = points.find(point => point[key] !== null);
  const last = [...points].reverse().find(point => point[key] !== null);
  svg.setAttribute('aria-label', values.length
    ? `${label}, first ${format(first[key])} on ${first.date}, last ${format(last[key])} on ${last.date}; gaps indicate missing data`
    : label + ', no data');
  if (values.length) {
    const max = Math.max(...values, 0.000001);
    let path = '';
    let connected = false;
    points.forEach((point, i) => {
      if (point[key] === null) { connected = false; return; }
      const x = 3 + i * 94 / (points.length - 1);
      const y = 23 - point[key] / max * 20;
      path += (connected ? ' L ' : ' M ') + x.toFixed(2) + ' ' + y.toFixed(2);
      connected = true;
      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('cx', x.toFixed(2));
      dot.setAttribute('cy', y.toFixed(2));
      dot.setAttribute('r', '1.8');
      svg.append(dot);
    });
    const line = document.createElementNS(svgNS, 'path');
    line.setAttribute('d', path);
    svg.prepend(line);
  }
  wrapper.append(svg);
  return wrapper;
}
function renderTable(data) {
  const flagged = new Set(data.brief.alerts.map(a => a.service));
  const unknown = new Set(data.brief.unevaluated);
  const body = $('rows');
  body.replaceChildren();
  const sorted = [...data.table].sort((a, b) =>
    Number(flagged.has(b.service)) - Number(flagged.has(a.service)) || a.service.localeCompare(b.service));
  for (const row of sorted) {
    const tr = element('tr');
    for (const value of [row.service, number.format(row.requests), number.format(row.errors),
      percent(row.errorRate), ms(row.medianDailyP95)]) tr.append(element('td', value));
    const trends = element('td');
    const points = data.trends[row.service];
    trends.append(sparkline(points, 'errorRate', 'Error rate', percent),
      sparkline(points, 'p95', 'p95 ms', ms));
    tr.append(trends);
    const signal = element('td');
    const kind = flagged.has(row.service) ? 'flag' : unknown.has(row.service) ? 'unknown' : '';
    signal.append(element('span', kind === 'flag' ? 'Flagged' : kind === 'unknown' ? 'Insufficient data' : 'No flag', 'badge ' + kind));
    tr.append(signal);
    body.append(tr);
  }
  if (!data.table.length) {
    const td = element('td', 'No records for this selection.');
    td.colSpan = 7;
    const tr = element('tr');
    tr.append(td);
    body.append(tr);
  }
  $('table-range').textContent = rangeLabel(data.range.from, data.range.to) + ' · Table values cover the selected date range. Signals compare the latest 7 days with the preceding 7 days.';
}
let request;
let initialized = false;
async function load() {
  if (request) request.abort();
  request = new AbortController();
  const controller = request;
  const params = new URLSearchParams();
  if (initialized) {
    params.set('from', $('from').value);
    params.set('to', $('to').value);
    if ($('service').value) params.set('service', $('service').value);
  }
  $('status').textContent = '';
  try {
    const response = await fetch('/api/usage?' + params, { signal: controller.signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to load dashboard.');
    if (!initialized) {
      for (const key of ['from', 'to']) {
        $(key).min = data.available.from;
        $(key).max = data.available.to;
        $(key).value = data.range[key];
      }
      for (const service of data.services) {
        const option = element('option', service);
        option.value = service;
        $('service').append(option);
      }
      initialized = true;
    }
    renderBrief(data.brief);
    renderTable(data);
    $('warnings').replaceChildren(...data.warnings.map(w => element('li', w.detail)));
    if (!data.warnings.length) $('warnings').append(element('li', 'No data quality warnings.'));
  } catch (error) {
    if (error.name !== 'AbortError') $('status').textContent = error.message;
  }
}
$('range-form').addEventListener('submit', event => { event.preventDefault(); load(); });
$('service').addEventListener('change', load);
load();
