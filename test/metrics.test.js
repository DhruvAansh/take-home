import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, median } from '../src/domain/metrics.js';

test('uses weighted error rate and median of available daily p95 values', () => {
  const result = summarize([
    { date: 'a', requests: 10, errors: 5, p95_ms: 100 },
    { date: 'b', requests: 90, errors: 1, p95_ms: 300 },
    { date: 'c', requests: 0, errors: 0, p95_ms: null }
  ]);
  assert.equal(result.errorRate, 0.06);
  assert.equal(result.medianDailyP95, 200);
  assert.equal(result.latencyDays, 2);
  assert.equal(median([]), null);
  assert.equal(summarize([]).errorRate, null);
});
