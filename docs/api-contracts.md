# API contracts

`contracts/openapi.yaml` is generated from FastAPI/Pydantic (`python scripts/export_contracts.py`;
`--check` fails on drift). The same command writes `frontend/src/lib/generated/backend.ts`, the wire types
the live client uses. `frontend/src/lib/generated/types.ts` holds presentation types, and the adapter in
`lib/api/live.ts` maps between the two.

## Common rules

- Base `/api/v1`; snake_case; integer paise; INR; UTC storage; merchant-local reporting dates.
- Lists: `{items,total,limit,offset}`, at most 100 per request.
- Errors: `{error:{code,message,details,request_id}}`.
- Private routes need the session cookie. Mutations also need a permitted `Origin` and `X-CSRF-Token`;
  the browser must send `credentials: 'include'`.
- 401 invalid session; 403 origin/CSRF; 404 absent or other merchant's object; 409 state or duplicate
  conflict; 413 limit; 422 validation; 429 rate limit; 503 provider/busy.

## Browser integration

`/connect` exchanges a one-time CLI credential for cookies and stores nothing in localStorage. Live mode is
the default. Mock mode must be chosen explicitly, shows a banner and is never an automatic fallback. The
adapter handles pagination, import issue and count mapping, reward IDs, decision enums, dates and the
stable simulation event ID. It does not infer contacts, payment methods, forecast confidence or profit.
Replays return the stored decision snapshot, not the current campaign state.

## CSV input

```csv
transaction_id,amount_paise,currency,timestamp,status
EXAMPLE_ID,100000,INR,2026-11-01T10:00:00+05:30,SUCCESS
```

Demonstration input only. Optional `merchant_id` must equal the session's merchant. Unsupported headers
are rejected (old VPA/note columns are not silently dropped or treated as consent). Identical reimports
are duplicates; changed values conflict; imported rows cannot trigger rewards.

## Coverage and settings

`POST /coverage` takes `{items:[{date,status,provenance,includes_simulated}]}` with status COMPLETE,
PARTIAL or UNKNOWN. Future days are rejected and only past days can be COMPLETE; duplicate date/scope
entries in a batch are rejected. `GET /coverage` filters by date range and scope. A missing record means
UNKNOWN, not a zero day. Declarations are claims with provenance, not verification, and new recorded
activity downgrades applicable COMPLETE days to PARTIAL (audited).
`GET/POST /settings/promotion` read and write type, rule parameters, reward cost, budget cap and duration
under strict campaign validation; there are no approval, counter or spend fields.

## Analytics (campaign-era)

`merchantmind_analytics/api.py` exposes `run(operation, dataset)` for `dashboard | analytics | forecast |
evaluation | recommendation | summary`, returning MetricsResult, TrendsResult, ForecastResult,
ForecastEvaluationResult, RecommendationResult and SummaryResult (all in OpenAPI and TypeScript).
The dataset carries transactions, config (timezone, start_date, end_date), context (lookback, simulation
inclusion, coverage, server as-of, horizon, locale) and merchant settings. Canonical transaction fields
are `merchant_id, transaction_id, amount_paise, timestamp, status`. The batch boundary rejects mixed
merchants and duplicates. `ANALYTICS_MODE=real` runs it; disabled analytics returns `status=UNAVAILABLE`
with `result=null` and a limitation, which the UI shows, and campaigns and reports still load.

Analytics endpoints take inclusive `start_date`/`end_date` (summary takes `report_date`); the frontend
defaults to the last 30 local days. `decline_threshold_percent` is 1-100 (default 10). Forecast horizon is
1-14 days. `GET /forecast/evaluation` runs a seven-day holdout (weekday mean vs flat baseline MAE) and
returns no invented score when data is insufficient. `GET /summaries/daily?report_date=&locale=en-IN|hi-IN`
returns deterministic grounded text. Forecasts need 28 complete training days and three observations per
predicted weekday. Suggested campaigns copy saved merchant parameters and still need approval and
activation; no uplift is inferred.

## Customer insights (read-only, merchant-scoped)

All accept optional `as_of` (timezone-aware) and return `model_version` (rule version `insights-1.0.0`).

| Endpoint | Returns |
|---|---|
| `GET /insights/segments?window_days=7..365` | Counts per segment, `provisional`, active buyers, typical gap, slowdown flag, limitations |
| `GET /insights/segments/{segment}?limit&offset` | Paginated customers (churn state and bilingual message, visits, spend, `can_message_email`), longest silence first |
| `GET /insights/credit-risk?band=&limit&offset` | Paginated payment-behaviour indicators for customers with credit, worst band first |
| `GET /insights/customers/{id}?credit_amount_paise=&trusted=` | Profile, payment indicator or null, per-channel consent, advisory `warning` or null |

Segments: CHAMPION, LOYAL, NEW, ONE_TIME, AT_RISK, LAPSED, NO_PURCHASES. Bands: LOW, MEDIUM, HIGH,
INSUFFICIENT_DATA. The warning is never blocking; without an amount it still reports a high-risk band, old
overdue money or a balance already above the suggested limit. Unknown segment names or out-of-range
parameters return 422; another merchant's customer returns 404.

## Lifecycle decisions

Exhausted campaigns stay active until expiry or completion and return SKIPPED_BUDGET. Replays keep their
original decision across refunds, completion and new campaigns. Simulator refunds change current status
without revoking rewards or counters. No real payment, message or refund is initiated.

## Account and commerce endpoints

OpenAPI and `backend.ts` hold the full bodies. All paths are under `/api/v1`.

| Group | Main endpoints | Boundary |
|---|---|---|
| Merchant accounts | `/auth/register`, `/verify`, `/login`, `/forgot-password`, `/reset-password`, `/logout-all` | Exact origin; shared attempt limits; single-use tokens; cookie sessions |
| Customers | `/customers`, `/customers/{id}`, `/portal-link`, `/consent-link`, `/marketing-revoke` | Merchant scope; contact change revokes consent and links |
| Customer portal | `/portal`, `/portal/acknowledge`, `/public/consent` | Customer-specific bearer link or purpose-specific consent token |
| Catalog | `/products`, `/products/{id}` | Integer paise; nullable cost and stock; edit version |
| Credit | `/credit/{customer_id}`, `/charges`, `/repayments`, `/credit/events/{id}/reverse`, `/credit/reminders/queue` | Append-only, idempotent, no overpayment; reminders queued explicitly |
| Sales | `/sales`, `/sales/{id}/void` | Atomic stock, snapshots, debt and collections, points, audit |
| Offers | `/offers/evaluate`, `/offers`, `/offers/{id}/approve|activate|complete` | Known-cost margin, budget, date and version checks |
| Loyalty | `/loyalty/settings`, `/loyalty/{customer_id}` | Merchant policy; append-only points |
| Retention | `/retention/preview`, `/retention/campaigns`, `/approve`, `/queue` | Confirmed opt-in, inactivity, cooldown, separate delivery |
| Insights | `/insights/*` (above) | Read-only |
| Operations | `/outbox`, `/health/ready`, `/metrics` | Merchant-safe outbox metadata; protected global gauges |

Credit posting, sales, reversals and voids need a `request_key`; reusing it with a different body or
resource returns 409. `TransactionView.source` includes MANUAL; `SessionView.is_demo` is a boolean.
Collection reports include manual paid sales and repayments but not unpaid credit-sale charges.
