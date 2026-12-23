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
    const extra = alert.extraErrors === null ? 'Extra errors unavailable.' :
      `${number.format(Math.round(alert.extraErrors))} extra errors versus baseline at current traffic.`;
    $('evidence').textContent = `Investigate ${alert.service}. ${extra} Review recent errors and changes. Coverage ${alert.current.days}/7 recent and ${alert.baseline.days}/7 baseline days.`;
    if (brief.alerts.length > 1) $('evidence').textContent += ` ${brief.alerts.length - 1} other service(s) flagged.`;
  } else {
    cards.append(card('Service needing attention', 'No service flagged'));
    $('evidence').textContent = 'No evaluated service met the alert thresholds.';
  }
  $('unevaluated').textContent = 'Unable to evaluate: ' + (brief.unevaluated.join(', ') || 'none') + '.';
}
function renderTable(data) {
  const flagged = new Set(data.brief.alerts.map(a => a.service));
  const unknown = new Set(data.brief.unevaluated);
  const body = $('rows');
  body.replaceChildren();
  for (const row of data.table) {
    const tr = element('tr');
    for (const value of [row.service, number.format(row.requests), number.format(row.errors),
      percent(row.errorRate), ms(row.medianDailyP95)]) tr.append(element('td', value));
    const signal = element('td');
    const kind = flagged.has(row.service) ? 'flag' : unknown.has(row.service) ? 'unknown' : '';
    signal.append(element('span', kind === 'flag' ? 'Flagged' : kind === 'unknown' ? 'Insufficient data' : 'No flag', 'badge ' + kind));
    tr.append(signal);
    body.append(tr);
  }
  if (!data.table.length) {
    const td = element('td', 'No records for this selection.');
    td.colSpan = 6;
    const tr = element('tr');
    tr.append(td);
    body.append(tr);
  }
  $('table-range').textContent = rangeLabel(data.range.from, data.range.to) + ' · Signals use the latest 7 days ending on the selected end date.';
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
