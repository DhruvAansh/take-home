import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize } from '../src/domain/normalize.js';
import { attentionBrief } from '../src/domain/insights.js';
import { getUsage } from '../src/api/usage.js';

const data = normalize(JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url))));
test('flags search, not payments-api, for the final week', () => {
  const brief = attentionBrief(data.rows, '2026-10-30');
  assert.deepEqual(brief.alerts.map(a => a.service), ['search']);
  assert.deepEqual(brief.alerts[0].reasons, ['error rate', 'latency']);
  assert.ok(Math.abs(brief.alerts[0].extraErrors - 29008.85) < 0.01);
});
test('requires five usable days in each window and both threshold components', () => {
  const rows = [];
  for (let day = 1; day <= 14; day++) {
    rows.push({ service: 'a', date: '2026-01-' + String(day).padStart(2, '0'),
      requests: 1000, errors: day > 7 ? 14 : 10, p95_ms: day > 7 ? 149 : 100 });
  }
  assert.equal(attentionBrief(rows, '2026-01-14').alerts.length, 0);
  rows[13].errors = 100;
  const sparse = rows.filter((_, i) => ![0, 1, 2].includes(i));
  assert.equal(attentionBrief(sparse, '2026-01-14').alerts.length, 0);
});
test('service filter leaves fleet brief unchanged and rejects invalid ranges', () => {
  const all = getUsage(data, new URLSearchParams());
  const filtered = getUsage(data, new URLSearchParams('service=payments-api'));
  assert.equal(filtered.table.length, 1);
  assert.deepEqual(filtered.brief, all.brief);
  for (const query of ['from=2026-02-30', 'to=2026-10-01&from=2026-10-02', 'service=unknown', 'x=1', 'to=2026-10-30&to=2026-10-29'])
    assert.throws(() => getUsage(data, new URLSearchParams(query)));
});
test('zero baselines use absolute thresholds without a ratio test', () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    service: 'zero', date: '2026-01-' + String(i + 1).padStart(2, '0'),
    requests: 1000, errors: i < 7 ? 0 : 5, p95_ms: i < 7 ? 0 : 100
  }));
  const alert = attentionBrief(rows, '2026-01-14').alerts[0];
  assert.deepEqual(alert.reasons, ['error rate', 'latency']);
  assert.equal(alert.extraErrors, 35);
  rows.forEach((r, i) => { if (i >= 7) { r.errors = 4; r.p95_ms = 99; } });
  assert.equal(attentionBrief(rows, '2026-01-14').alerts.length, 0);
});
test('lists services that cannot be evaluated', () => {
  const brief = attentionBrief([{ service: 'sparse', date: '2026-01-14', requests: 10, errors: 0, p95_ms: null }], '2026-01-14');
  assert.deepEqual(brief.unevaluated, ['sparse']);
  assert.deepEqual(brief.alerts, []);
});
test('trends cover fourteen calendar days and preserve missing observations', () => {
  const result = getUsage(data, new URLSearchParams('to=2026-10-19&service=web-gateway'));
  const trend = result.trends['web-gateway'];
  assert.equal(trend.length, 14);
  assert.equal(trend[0].date, '2026-10-06');
  assert.deepEqual(trend.at(-1), { date: '2026-10-19', errorRate: null, p95: null });
  assert.equal(result.trends.search.at(-1).date, '2026-10-19');
});
test('latency-only alerts retain improved error rates without positive extra errors', () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    service: 'faster-errors', date: '2026-01-' + String(i + 1).padStart(2, '0'),
    requests: 1000, errors: i < 7 ? 20 : 10, p95_ms: i < 7 ? 100 : 250
  }));
  const alert = attentionBrief(rows, '2026-01-14').alerts[0];
  assert.deepEqual(alert.reasons, ['latency']);
  assert.ok(alert.current.errorRate < alert.baseline.errorRate);
  assert.equal(alert.extraErrors, -70);
});
