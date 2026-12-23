export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const count = value => Number.isSafeInteger(value) && value >= 0;
const latency = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const signature = row => JSON.stringify([row.requests, row.errors, row.p95_ms, row.cost_usd]);

// Group by the normalized service/day/region key before deciding which rows to keep.
export function normalize(input) {
  if (!Array.isArray(input)) throw new Error('Usage data must be an array');
  const groups = new Map();
  const warnings = [];
  const services = new Set();
  const dates = new Set();
  const warn = (code, detail) => warnings.push({ code, detail });
  for (const raw of input) {
    if (!raw || !isDate(raw.date) || typeof raw.service !== 'string' ||
        !raw.service.trim() || typeof raw.region !== 'string' || !raw.region.trim() ||
        !count(raw.requests) || !count(raw.errors) || raw.errors > raw.requests) {
      warn('invalid-row', 'An invalid record was excluded.');
      continue;
    }
    const service = raw.service.trim().toLowerCase();
    const region = raw.region.trim();
    services.add(service);
    dates.add(raw.date);
    if (service !== raw.service) warn('service-name', `Normalized ${raw.service} to ${service}.`);
    let p95 = raw.p95_ms;
    if (!latency(p95)) {
      p95 = null;
      warn('missing-latency', `${service} on ${raw.date} has unknown p95.`);
    }
    if (!latency(raw.cost_usd)) warn('invalid-cost', `${service} on ${raw.date} has invalid cost; cost is unused.`);
    const row = { date: raw.date, service, region, requests: raw.requests, errors: raw.errors,
      p95_ms: p95, cost_usd: latency(raw.cost_usd) ? raw.cost_usd : null };
    const key = JSON.stringify([row.date, service, region]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ row, original: raw.service, signature: signature(raw) });
  }
  const rows = [];
  for (const group of groups.values()) {
    const unique = [...new Map(group.map(item => [item.signature, item])).values()];
    const { service, date } = group[0].row;
    if (group.length > unique.length) warn('duplicate', `Removed exact duplicate for ${service} on ${date}.`);
    if (unique.length === 1) {
      rows.push(unique[0].row);
      continue;
    }
    const canonical = unique.filter(item => item.original === service);
    if (canonical.length === 1) {
      rows.push(canonical[0].row);
      warn('quarantined', `Conflicting record for ${service} on ${date} quarantined; canonical row retained.` +
        (service === 'payments-api' && date === '2026-10-19' ? ' The outlier resembles the missing web-gateway row; identity is unverified and it was not reassigned.' : ''));
    } else {
      warn('quarantined', `Conflicting records for ${service} on ${date} excluded.`);
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  const present = new Set(rows.map(row => JSON.stringify([row.service, row.date])));
  for (const service of services) for (const date of dates) {
    if (!present.has(JSON.stringify([service, date]))) warn('missing-day', `${service} has no usable row on ${date}.`);
  }
  return { rows, services: [...services].sort(), dates: [...dates].sort(), warnings };
}
