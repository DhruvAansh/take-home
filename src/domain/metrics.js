export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function summarize(rows) {
  const requests = rows.reduce((sum, row) => sum + row.requests, 0);
  const errors = rows.reduce((sum, row) => sum + row.errors, 0);
  const dailyP95 = rows.map(row => row.p95_ms).filter(value => value !== null);
  return { requests, errors, errorRate: requests ? errors / requests : null,
    medianDailyP95: median(dailyP95),
    days: new Set(rows.map(row => row.date)).size,
    latencyDays: new Set(rows.filter(row => row.p95_ms !== null).map(row => row.date)).size };
}

export function serviceMetrics(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.service)) groups.set(row.service, []);
    groups.get(row.service).push(row);
  }
  return [...groups].map(([service, items]) => ({ service, ...summarize(items) }))
    .sort((a, b) => a.service.localeCompare(b.service));
}
