import { shiftDate } from './insights.js';
import { summarize } from './metrics.js';

// Preserve missing days as gaps so charts never imply zero activity.
export function serviceTrends(rows, services, end) {
  const dates = Array.from({ length: 14 }, (_, i) => shiftDate(end, i - 13));
  const groups = new Map();
  for (const row of rows) {
    if (row.date < dates[0] || row.date > end) continue;
    const key = JSON.stringify([row.service, row.date]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return Object.fromEntries(services.map(service => [service, dates.map(date => {
    const day = groups.get(JSON.stringify([service, date]));
    const metrics = day ? summarize(day) : null;
    return { date, errorRate: metrics?.errorRate ?? null, p95: metrics?.medianDailyP95 ?? null };
  })]));
}
