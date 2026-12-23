import { isDate } from '../domain/normalize.js';
import { serviceMetrics } from '../domain/metrics.js';
import { attentionBrief } from '../domain/insights.js';
import { serviceTrends } from '../domain/trends.js';

export function getUsage(dataset, params) {
  const allowed = new Set(['service', 'from', 'to']);
  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) throw new Error('Unknown or repeated parameter.');
  }
  const service = params.get('service') || '';
  const from = params.get('from') ?? dataset.dates[0];
  const to = params.get('to') ?? dataset.dates.at(-1);
  if (service && !dataset.services.includes(service)) throw new Error('Unknown service.');
  if (!isDate(from) || !isDate(to) || from > to ||
      from < dataset.dates[0] || to > dataset.dates.at(-1)) {
    throw new Error('Choose a valid date range within the available data.');
  }
  const selected = dataset.rows.filter(r => r.date >= from && r.date <= to && (!service || r.service === service));
  return {
    range: { from, to }, available: { from: dataset.dates[0], to: dataset.dates.at(-1) },
    services: dataset.services, table: serviceMetrics(selected),
    brief: attentionBrief(dataset.rows, to),
    trends: serviceTrends(dataset.rows, dataset.services, to), warnings: dataset.warnings
  };
}
