# Setup, running, testing and operations

Mail defaults to an encrypted local preview, so no email, payment or AI credentials are needed.
Public deployment is paused; nothing here authorizes publishing, sending external mail or
contacting customers.

## Requirements

- Python 3.12+ (3.14 works on the development laptop) and Node.js.
- A PostgreSQL 15+ server on localhost (any local install).
- Windows: the Makefile uses `.venv-win`; elsewhere `.venv`. Commands below use the Makefile.
  On 25 November the bundled psycopg driver loads normally; PostgreSQL server installation and
  database configuration remain required. No Windows security change is needed.

## First-time setup

```bash
make install                              # virtualenv, locked dependencies, editable installs
python scripts/create_local_env.py       # creates private keys in .env (prints no secrets)
npm ci --ignore-scripts
```

Edit `.env` so `DATABASE_URL` points at your development database and `TEST_DATABASE_URL` at a
throwaway one. Format: `postgresql+psycopg://USER:PASSWORD@HOST:5432/NAME`, plus `?sslmode=require`
for hosted databases. Use a direct or session-pooler connection, never a transaction pooler
(port 6543). Never commit `.env`; a lost encryption key makes stored mail unrecoverable.

**Tests truncate every table** and refuse to run unless the database name ends in `_test`. Never point
`TEST_DATABASE_URL` at data you want to keep. `python scripts/check_test_db.py` validates the URL and
connection and prints only host, port and database name.

```bash
make migrate     # alembic upgrade head
make run         # API on http://127.0.0.1:8000  (docs at /docs, liveness at /api/v1/health)
npm run dev      # frontend on http://localhost:3000
```

Open <http://localhost:3000/account>, register, verify through the development-only email preview and
sign in. `/connect` accepts a one-time demo credential:

```bash
DEMO_ENABLED=true python -m app.cli create-demo-session --merchant-name 'Demo Shop'
```

The credential is exchanged once through `POST /api/v1/demo/session` for an HttpOnly session cookie
(`merchantmind_session`) and a readable CSRF cookie (`merchantmind_csrf`, sent back as `X-CSRF-Token`
on mutations). Use the real browser origin with `credentials: 'include'`. No credential belongs in a
`NEXT_PUBLIC_*` variable.

## Verification

```bash
make lint              # ruff check and format check
make check-contracts   # OpenAPI/TypeScript drift
make test              # pytest: api, analytics, contract (needs TEST_DATABASE_URL for DB tests)
npm run typecheck && npm test && npm run build && npm run lint
npx playwright install chromium && make test-live   # real browser + API + PostgreSQL
```

Run browser tests after the Python tests, not concurrently (the Python tests truncate tables). The live
tests start isolated servers on ports 13001/18001 and create unique test merchants.
`PLAYWRIGHT_PRODUCTION=true make test-live` exercises an optimized build with the strict CSP.
Plain `pytest` without `TEST_DATABASE_URL` runs non-database tests and skips the rest.
`alembic -c backend/alembic.ini check` confirms the models match the migrated schema.
Regenerate contracts after any API schema change with `python scripts/export_contracts.py`.

## Configuration (`.env`, see `.env.example`)

- `DEMO_ENABLED=true` enables demo exchange and simulation endpoints.
- `ANALYTICS_MODE`: `real` (default) runs the analytics engine; `foundation` validates inputs only;
  `unavailable` disables it.
- `ALLOWED_ORIGINS`: JSON array of frontend origins. `COOKIE_SECURE=true` is required over HTTPS.
- `MAIL_DELIVERY_MODE=outbox` never sends mail; the development inbox needs local/test mode, demos
  enabled and the exact origin, and is disabled in production.
- `APP_ENV=production` requires secure cookies, disabled demos, HTTPS, private mail and metrics keys,
  SMTP with STARTTLS and a private database URL; readiness rejects an owner or superuser runtime role.

## Mail and the worker

Messages stay encrypted in PostgreSQL. Verification and recovery links are single-use and last 30
minutes; customer portal links 7 days; consent invitations 2 days; unsubscribe links 90 days.
`python -m app.services.worker --once` reports PREVIEW_ONLY and never connects to SMTP. A configured
SMTP worker uses STARTTLS, a timeout, stable Message-IDs, five attempts and exponential back-off, and
recovers expired leases. Delivery is at-least-once: a crash after the server accepts a message but
before it is marked SENT can duplicate a notice. Marketing delivery additionally needs
`MARKETING_DELIVERY_ENABLED=true`, current confirmed consent, an unchanged email and the cooldown;
revoked messages are suppressed. Due notices are queued explicitly from the ledger page.

## Health, monitoring and backups

- `/api/v1/health` is liveness; `/api/v1/health/ready` checks PostgreSQL (production also checks the
  runtime role's privileges). `/api/v1/metrics` needs `Authorization: Bearer <METRICS_TOKEN>` and
  exposes outbox gauges only. Errors carry request IDs, never SQL, tokens or message bodies.

## Parked: production launch (do not run now)

The Docker and reverse-proxy production files were removed as unused; they are in git history before the
repository clean-up. Outline for later: configure a domain and ingress protections; keep production secrets
in a private env file; run migrations with an owner role, then provision a restricted runtime role with
`scripts/provision_runtime_role.py` (repeat after migrations); point the API and worker at the runtime role
only; verify readiness, TLS, headers, account recovery and sender deliverability in staging; set up metric
scraping, alerting and scheduled encrypted backups with a restore drill. The frontend uses per-response
script nonces and dynamic rendering, and customer token fragments are cleared from the URL. No remote CI
run, certificate, SMTP acceptance, alert delivery or production restore has been observed.

### Browser verification on Windows

The browser-test launcher chooses `.venv-win/Scripts/python.exe` on Windows and `.venv/bin/python`
elsewhere. Set `PLAYWRIGHT_PYTHON` only to override the project interpreter. Live configuration reads
`TEST_DATABASE_URL` from the root ignored `.env` (an existing environment variable takes precedence)
and refuses a database name that does not end in `_test`. No database is created or migrated by this
launcher: complete the Python migration/test pass first, then run live browser tests separately.

Demo tests require no database and start an isolated frontend on port 13002:

```powershell
# Use an existing Edge installation without downloading Chromium:
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:demo
# After backend verification, run the live journeys on ports 13001/18001:
npm run test:live
```

Omit `PLAYWRIGHT_CHANNEL` when using Playwright's installed Chromium. Set `PLAYWRIGHT_PRODUCTION=true`
to build and exercise production mode. The demo, live development and live production suites use
separate build directories. Neither suite reuses an existing server or captures browser traces.
### Windows commands without Make

Use Node.js 24 for the local test launchers. The environment below already exists on the development
laptop; these commands do not install or configure PostgreSQL. Configure that first before migration.
Run from the repository root in PowerShell:

```powershell
# API, after database setup:
$env:DEMO_ENABLED = 'true'
$env:ANALYTICS_MODE = 'real'
.venv-win/Scripts/python.exe -m alembic -c backend/alembic.ini upgrade head
.venv-win/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
# In a separate terminal, frontend:
npm run dev
# Frontend checks:
npm run typecheck
npm test
npm run lint
npm run test:launchers
```

`npm run test:demo` requires no PostgreSQL; `npm run test:live` requires the disposable test database
and completed migrations. Keep the live browser pass separate from destructive Python database tests.