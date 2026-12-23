import { summarize } from './metrics.js';

export function shiftDate(date, days) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function increase(current, baseline, absolute) {
  return current !== null && baseline !== null && (baseline === 0 || current >= 1.5 * baseline) && current - baseline >= absolute - 1e-10;
}

export function attentionBrief(rows, end) {
  const recentStart = shiftDate(end, -6);
  const baselineEnd = shiftDate(end, -7);
  const baselineStart = shiftDate(end, -13);
  const recent = rows.filter(r => r.date >= recentStart && r.date <= end);
  const prior = rows.filter(r => r.date >= baselineStart && r.date <= baselineEnd);
  const services = [...new Set(rows.map(r => r.service))].sort();
  let eligible = 0;
  const unevaluated = [];
  const alerts = [];
  for (const service of services) {
    const current = summarize(recent.filter(r => r.service === service));
    const baseline = summarize(prior.filter(r => r.service === service));
    const rateEligible = current.days >= 5 && baseline.days >= 5 &&
      current.errorRate !== null && baseline.errorRate !== null;
    const latencyEligible = current.latencyDays >= 5 && baseline.latencyDays >= 5 &&
      current.medianDailyP95 !== null && baseline.medianDailyP95 !== null;
    if (rateEligible || latencyEligible) eligible++;
    else unevaluated.push(service);
    const reasons = [];
    if (rateEligible && increase(current.errorRate, baseline.errorRate, 0.005)) reasons.push('error rate');
    if (latencyEligible && increase(current.medianDailyP95, baseline.medianDailyP95, 100)) reasons.push('latency');
    if (!reasons.length) continue;
    const extraErrors = rateEligible ? current.errors - current.requests * baseline.errorRate : null;
    alerts.push({ service, current, baseline, reasons, extraErrors,
      latencyIncrease: latencyEligible ? current.medianDailyP95 - baseline.medianDailyP95 : null });
  }
  alerts.sort((a, b) => Math.max(0, b.extraErrors ?? 0) - Math.max(0, a.extraErrors ?? 0) ||
    (b.latencyIncrease ?? 0) - (a.latencyIncrease ?? 0) || a.service.localeCompare(b.service));
  return { windows: { recentStart, end, baselineStart, baselineEnd }, alerts, eligible, unevaluated, total: services.length };
}
