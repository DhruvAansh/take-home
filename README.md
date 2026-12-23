# Service Operations Dashboard

A local morning dashboard for an operations lead reviewing 30 days of service usage. It highlights services with worsening reliability or latency and shows the evidence behind each signal.

## Run

Requires Node.js 18.20.0 or newer. There are no dependencies to install.

```sh
npm start
```

Open http://127.0.0.1:3000. Set `PORT` to use another local port. Run the tests with `npm test`.

## Using the dashboard

The fleet-wide brief compares the seven calendar days ending on the selected end date with the preceding seven days. Changing the service filter only changes the table. The date range controls table totals and the brief's end date. The 14-day charts follow that end date, with gaps for missing observations. Each sparkline uses its own vertical scale.

The read-only API is available at `GET /api/usage`. Optional parameters are `service`, `from` and `to`, for example `/api/usage?service=search&from=2026-10-01&to=2026-10-30`. Dates must fall within the dataset. Invalid parameters return HTTP 400.

## Decisions and data quality

- Error rate is total errors divided by total requests. Median daily p95 summarizes available daily p95 values and cannot be interpreted as a combined request-level p95.
- An alert requires at least five usable days per window for the metric. Error rate must rise by at least 0.5 percentage points and 1.5 times the baseline, or median daily p95 by at least 100 ms and 1.5 times the baseline. A zero baseline uses the absolute threshold alone.
- Extra errors equal current errors minus current requests multiplied by the baseline error rate. Alerts are investigation signals. They do not establish an incident or its cause.
- The original JSON is preserved. Service names are normalized and the exact October 12 duplicate is removed. The normal October 19 payments-api row is retained. The conflicting Payments-API outlier is quarantined. It resembles the missing web-gateway row, but its identity is unverified and it is never reassigned.
- Missing p95 values remain unknown. The negative cost is invalid and cost is unused. Missing days are reported without assuming zero traffic.

## What I changed in the initial plan

I added median daily p95 to the metrics and alerts, refined the October 19 handling to retain the normal payment record, and corrected the initial payments-api example. The supplied data flags search, not payments-api, for the window ending October 30.

## Project layout

- `src/domain/` contains normalization, metrics, alert rules and trend data.
- `src/api/` validates filters and assembles the response.
- `src/server.js` serves the API and a fixed allowlist of static assets on localhost.
- `public/` contains the accessible dashboard and inline SVG charts.
- `test/` covers data cleaning, metrics, alerts and filtering.
- `data/` contains the supplied input. The requirements and execution plan are in `BRD-AND-EXECUTION-PLAN.md`.

The app uses built-in Node modules, text nodes for data rendering, a restrictive content security policy and no credentials. It is a local demonstration without authentication. A production deployment would need access controls and operational monitoring.

## One thing I would change

Add upstream record identifiers and correction history so conflicting observations can be resolved reliably.

## What I would do next

- Tune the alert thresholds against real incident history. The current values are starting points.
- Break search down by endpoint and recent deployments, if that data is available.
