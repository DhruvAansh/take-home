# BRD & Execution Plan — Service Operations Dashboard

## Business objective

An operations lead has ten minutes each morning to decide which of eight services to investigate. The dashboard should identify deterioration, show supporting evidence and make data limitations visible.

## Requirements

### Core

- One command starts a local dashboard and a small read-only API.
- Filter the service table by service and date range.
- Show a fleet-wide morning brief and three cards for the service needing attention, its error rate and its median daily p95.
- Compare the last seven calendar days with the preceding seven days, anchored to the selected end date.
- Show requests, errors, error rate and median daily p95 per service in the table.
- Keep the morning brief fleet-wide when the service filter changes.

### Alert rules

Flag a service when either condition holds

- Error rate is at least 1.5 times baseline and increases by at least 0.5 percentage points.
- Median daily p95 is at least 1.5 times baseline and increases by at least 100 ms.

Require at least five distinct days of usable data in each seven-day window for the metric being evaluated. Calculate error rate from summed errors divided by summed requests. Calculate extra errors as current errors minus expected errors at the baseline rate using current requests. Show both windows, coverage and evidence. Rank qualifying services by positive extra errors, then p95 increase, with a stable name tie-break. A zero baseline cannot establish a ratio and is treated as insufficient for that rule. Show a clear no-alert or insufficient-data state when appropriate.

The p95 metric is the median of available daily p95 values, labelled explicitly as such. It is a latency trend indicator and does not represent a combined request-level p95.

## Data handling

The supplied file contains 241 records covering October 1–30, 2026.

- Normalize service names by trimming and lowercasing.
- Remove the exact duplicate for payments-api on October 12.
- On October 19 retain the normal payments-api row. Quarantine the conflicting Payments-API outlier. Its values resemble the missing web-gateway row, but its identity is unverified. Never reassign it.
- Preserve missing p95 as unknown and omit it from latency medians and coverage.
- Treat the negative cost as invalid. Cost is outside dashboard metrics.
- Report missing service days without inventing zero usage.
- Validate dates, counts and nonnegative latency. Record warnings for excluded data.
- Keep the original input unchanged.

## Stack and architecture

Node.js built-in HTTP server, JavaScript with JSDoc where useful, HTML and CSS, and the built-in Node test runner. Zero runtime or development dependencies. Load and normalize JSON once at startup. Serve a fixed static allowlist, bind to localhost by default, validate query parameters and render data with text nodes. Authentication and production hosting are outside local-demo scope.

```text
data/service-usage.json
src/server.js
src/api/usage.js
src/domain/normalize.js
src/domain/metrics.js
src/domain/insights.js
public/index.html
public/styles.css
public/app.js
test/normalize.test.js
test/metrics.test.js
test/insights.test.js
BRD-AND-EXECUTION-PLAN.md
README.md
package.json
.gitignore
```

## API

GET /api/usage accepts optional service, from and to parameters. Return fleet-wide insights anchored to the selected end date, filtered table metrics, service options and data-quality notes. Reject invalid dates, unknown services and reversed ranges with HTTP 400. The date range controls table metrics. The brief always uses the fourteen calendar days ending on the selected end date.

## Execution plan

1. Commit the approved requirements and project scaffold.
2. Implement normalization and core metric calculations with tests. Commit.
3. Implement the read-only API and dashboard with service filtering. Commit.
4. Add date filtering and the fleet-wide attention brief with alert tests. Verify search is flagged and payments-api is not for the full dataset ending October 30. Commit.
5. Run tests and smoke checks, document setup, limitations and one future improvement. Commit.

## Acceptance criteria

- npm start launches the dashboard; npm test runs the tests.
- Service filtering changes the table while the brief remains fleet-wide.
- Metrics and alerts use the documented calculations and coverage rules.
- Tests cover duplicate and conflict handling, missing values, weighted rates and alert thresholds.
- Search is flagged and payments-api is not for the full dataset ending October 30.
- README explains setup, decisions, data issues and one improvement.
- No secrets or employer code are included.

## Scope and future improvement

Search and cost aggregation are out of scope. A future upstream record identifier and correction history would make conflicting records resolvable with confidence. Public publication requires a repository destination and confirmation that the supplied dataset may be shared.
