import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize, isDate } from '../src/domain/normalize.js';

const input = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url)));
test('normalizes the supplied data without reassigning the outlier', () => {
  const { rows, services, warnings } = normalize(input);
  assert.equal(services.length, 8);
  assert.equal(rows.length, 239);
  const payment = rows.find(r => r.service === 'payments-api' && r.date === '2026-10-19');
  assert.equal(payment.requests, 95398);
  assert.equal(rows.some(r => r.service === 'web-gateway' && r.date === '2026-10-19'), false);
  assert.equal(rows.filter(r => r.p95_ms === null).length, 2);
  for (const code of ['duplicate', 'quarantined', 'missing-day', 'invalid-cost'])
    assert.ok(warnings.some(w => w.code === code));
});
test('rejects invalid dates and counts', () => {
  assert.equal(isDate('2026-02-30'), false);
  assert.equal(normalize([{ date: '2026-01-01', service: 'a', region: 'r', requests: 1, errors: 2 }]).rows.length, 0);
});
