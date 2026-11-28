# Architecture

## Boundaries

The frontend owns the browser. The backend owns HTTP, authorization, persistence, campaign actions and
infrastructure. The analytics package (`analytics`) owns calculations and grounded summaries as
pure functions that never touch the database or campaigns. A separate worker process drains the mail
outbox. There is no broker, payment integration or AI action permission.

## Decisions and alternatives

| Choice | Why | Alternative / tradeoff |
|---|---|---|
| FastAPI + Pydantic | Typed validation, generated API contract, same language as analytics | Django has more built-in admin but a larger structure |
| PostgreSQL | Transactions, row locks, partial unique indexes, relational tenant constraints | SQLite cannot verify the same locking |
| Synchronous SQLAlchemy and sync routes | Simple transaction boundaries (thread pool) | Async can scale I/O but adds lifecycle complexity; measure first |
| Alembic | Versioned schema for everyone | `create_all` does not evolve an existing schema |
| Integer paise | Exact sums and comparisons | Floats are unsuitable for money |
| Opaque cookie sessions | Server-side revocation, expiry, logout | JWTs need separate revocation; bearer storage exposes tokens to JS |
| Merchant-row serialization | Simple correctness across actions and imports | Finer locks raise throughput at a complexity cost |
| Generated OpenAPI and TypeScript | One authoritative schema, reviewable drift | Hand-kept schemas drift |
| Pure analytics package | No fabricated metrics; backend keeps authority | A stub could be mistaken for real calculations |
| Insights as pure rules, SQL only loads rows | Explainable, testable without a database, `model_version` on every response | A trained model is unjustified without real data |
| Append-only consent records | Auditable per-channel history; latest row wins | A single boolean loses history |

## Mutation transaction

Authenticate and validate input; acquire the merchant lock; recheck the session; take the campaign
lock when needed; recheck server time and state; mutate and audit; commit; return. A failed mutation
rolls back everything. Transient deadlocks retry the whole transaction at most twice. Session expiry
and revocation are rechecked after the lock. Browser actions also need a valid origin and CSRF proof.
All events for a merchant serialize before deduplication, so a second identical request sees the first
committed decision. Database uniqueness is a second safeguard; unexpected integrity errors roll back
and return a safe 409.

## Campaigns and transactions

- Draft, approval and activation are separate. One ACTIVE campaign per merchant (partial unique index).
  Eligibility is `starts_at <= server_now < ends_at` using server time. Expiry is reconciled during
  activation and event mutations. Exhaustion stops issuance but not counting. Active parameters cannot
  be edited.
- Nth rewards use the accepted successful count modulo N; threshold rewards use
  `previous < threshold <= current`, once. Remaining budget is cap minus consumed minus reserved.
- CSV establishes immutable recorded history: identical reimports are duplicates, changed values are
  conflicts, invalid rows are reported, and CSV rows cannot trigger rewards. A transaction ID cannot be
  reused later. A simulator-only full refund changes SUCCESS to REFUNDED without undoing issued rewards
  or accepted counters, so net analytics and historical campaign activity are different measures.

## Analytics consistency

Related reads run in one repeatable-read, read-only PostgreSQL snapshot with up to 90 days of
lookback, explicit coverage, settings, timezone and simulation inclusion. The snapshot is materialized
and released before the provider runs. Missing coverage means UNKNOWN; no imported file implies a
complete day. Output is validated against operation-specific schemas.

## Commerce and customers

Paid manual sales create collection transactions; credit sales create debt; repayments create
collections. Price and cost snapshots are immutable. Reversals append entries; sale voids restock and
reverse accounting together. Request keys bind an operation and its input to a stored result.
Offer approval needs known costs, exact integer margin checks and a budget covering maximum
redemptions; activation and redemption recheck product versions and dates. Loyalty discounts keep the
minimum margin.

Customer portal links are bearer capabilities for one customer's ledger and acknowledgements. They
expire, are revoked when the email changes, are stored hashed, encrypted in the outbox, sent in URL
fragments, cleared from history and afterwards sent only in `Authorization` headers. Consent is
confirmed by the customer, never a merchant checkbox, and recorded per channel (`marketing_consents`).
Marketing queueing and delivery recheck consent, destination and cooldown. SMTP is at-least-once.

## Customer insights

Read-only endpoints under `/api/v1/insights`. `services/insights.py` runs one grouped SQL query (one row
per customer per local day, merchant-scoped, 400-day lookback, `as_of` aware), calls the pure functions in
`merchantmind_analytics/insights`, and shapes the response. The credit warning is advisory and never
blocks a sale. Index `ix_sales_merchant_customer_created` supports the query. Rules and thresholds are in
`analytics-methodology.md`.

## Security limits

Argon2id passwords, verified email and opaque revocable sessions. Demo and simulator endpoints are off in
production. Account attempts use shared PostgreSQL limits; password hashing has bounded concurrency. Body,
CSV, report, horizon and pagination limits bound work. The local limiter is per process and not
distributed protection. Errors never include raw input, SQL or credentials. A trigger rejects updates and
deletes of audit and ledger rows (including consent records); a database owner can bypass it, so it does
not protect against a compromised DBA. The prepared runtime role cannot alter ledgers or own tables.

## How the three parts were integrated

Sources were a Next.js frontend (with a mock API) and an input-validation-only analytics package.
Bundled environments, build outputs, raw datasets and the mock's in-memory backend were not imported.
Integration changes sit at the boundary: branding, a credentialed CSRF-aware live adapter, request dates,
wire-to-view mapping, supported CSV examples, and independent loading of campaigns and reports when
analytics is unavailable. The OpenAPI schema generates the TypeScript wire types
(`frontend/src/lib/generated/backend.ts`); the frontend's presentation types stay separate and the
adapter in `lib/api/live.ts` maps between them. The analytics package's missing calculations (metrics,
trends, forecast, evaluation, recommendations, summaries) were implemented in this workspace at the
user's request, and its canonical validation was aligned with backend bounds. Passing tests does not
replace human review of these interfaces.


## Learning the MerchantMind backend

A plain-language walkthrough of the backend design. Read it with the source files it names.

### 1. What an API does

The website sends an HTTP request such as `POST /api/v1/campaigns`. FastAPI selects a route,
validates the body, checks the merchant session, calls a service, and returns JSON.
The browser never connects directly to PostgreSQL: the API is where we enforce permissions.

Start with `app/main.py` and `app/routers/api.py`. Open `/docs` when the server runs to see the
generated interface. OpenAPI is a machine-readable contract the frontend can use to generate
TypeScript types. It is not a separate server.

### 2. Schemas, models, and migrations have different jobs

`app/schemas/api.py` describes acceptable HTTP data. Pydantic rejects unexpected fields and invalid
types. The client can request a budget; it cannot submit how much has already been spent.

`app/db/models.py` describes stored records and relationships. SQLAlchemy translates Python
queries to parameterized SQL. Database constraints protect against mistakes from other writers
as well as this API. Do not confuse input validation with database integrity: we need both.

Alembic migrations describe changes to the actual database. Changing a Python model alone does
not update an existing database's tables. The checked-in migration makes that change repeatable.

### 3. Sessions answer 'who is making this request?'

The local CLI creates a private, one-time demo credential. The exchange endpoint replaces it with
a browser cookie. PostgreSQL stores the token's hash, so reading the table does not reveal usable
session cookies. Expiry and revocation are checked on requests.

HttpOnly prevents JavaScript from reading the session cookie. Cookies are automatically sent
by browsers, so mutations also need CSRF proof. CORS controls which browser origins can read
responses; it is not a substitute for CSRF or merchant authorization.

The merchant ID comes from the session, never from a trusted-looking JSON field. Every private
lookup uses that merchant ID. Returning 404 for another merchant's campaign avoids disclosing
whether the campaign exists.

### 4. Transactions answer 'what if something fails halfway?'

Suppose a payment advances the counter, consumes budget, creates a reward, and writes an audit
entry. If creating the reward fails, leaving the counter changed would corrupt future decisions.
A database transaction commits all those changes together or rolls them all back.

Read `app/services/transactions.py`, then `app/services/rewards.py`. The service commits only
after the whole operation succeeds. It does not make external network calls while holding locks.

### 5. Locks answer 'what if two requests happen together?'

Imagine only ₹100 of reward budget remains and two eligible payments arrive. Without locking,
both might read ₹100 and both issue a ₹100 reward. The merchant-row lock makes the operations
take turns. The second reads the first operation's committed spending and skips its reward.

The database also enforces uniqueness and nonnegative budget arithmetic. This layered approach
is stronger than a Python `if` check alone. Per-merchant serialization is deliberately simple;
later performance measurements may justify smaller lock scopes.

### 6. Idempotency answers 'what if the browser retries?'

Networks can lose a response after the server commits. Retrying must not issue a second reward.
An event ID and canonical payload fingerprint identify the request. An identical replay returns
the stored decision; the same ID with changed data returns 409.

A transaction ID is separate: a client cannot evade event deduplication by giving the same
transaction a new event ID. Imported history is also excluded from simulated reward processing.

### 7. Time and money need explicit meanings

Money is integer paise, so ₹8,500 is 850000. The analytics package handles average rounding; the backend never uses
binary floats for financial decisions. UTC is the storage timezone; merchant-local dates determine
day boundaries. Server time after locking determines reward eligibility, not a client timestamp.

Refunding a simulated successful payment changes current net metrics, but it preserves an issued
reward and its historical acceptance decision. A report must state which measure it shows.

### 8. Analytics is a separate module

The adapter fetches authorized records and passes them to the analytics package, which computes totals, trends,
forecasts and summaries. The adapter adds reporting dates, historical lookback, coverage and
settings. It never gives the analytics package database credentials.

Missing dates are not automatically zero-sales dates. A complete zero-transaction day and an
unknown day mean different things. The package now supplies those calculations. Insufficient forecast history is an honest result,
while configured foundation mode can still intentionally disable calculations.

### 9. Tests demonstrate behavior

Schema tests exercise malicious/invalid inputs. PostgreSQL integration tests exercise actual
constraints and transactions. Concurrent tests deliberately send competing events. Failure
injection proves the rollback boundary. SQLite would not demonstrate PostgreSQL's row locks.

Running the checks on every change reveals incompatible merges early. A green local run
is evidence for tested behavior; it is not proof of public production readiness.

### Suggested reading order

1. Run the health endpoint and inspect `main.py`.
2. Read `CampaignCreate` and compare it with `Campaign`.
3. Trace create -> approve -> activate through route and service.
4. Trace a simulated payment and its replay.
5. Read the final-budget race and injected-failure tests.
6. Inspect the analytics adapter and the API contract.
7. Read `services/insights.py` and compare it with the pure rules in `analytics/.../insights/`.

### 10. Connecting the frontend and analytics without weakening backend rules

An adapter translates one interface into another. The original frontend screens expected
`spent_budget_paise`; the database/API uses `consumed_paise`. We map the field at the browser API
boundary. We do not remove authorization or change budget arithmetic to match a mock implementation.
The actual wire types now come from FastAPI's generated OpenAPI, while presentation types remain
separate. A generated-type drift check makes an incompatible server change visible in CI.

The analytics package's models forbid extra fields. We send exactly their five transaction fields and three
config fields; coverage and history go into a separate context. `real` mode now executes
those functions and checks their output schemas; `foundation` remains a validation-only diagnostic mode.

Day coverage is authenticated metadata with provenance. It is scoped to whether simulations are
included, and new activity invalidates a previous COMPLETE declaration. This prevents a forecast
from treating incomplete exports as complete zero-sales days. A merchant declaration still does
not independently verify bank settlement or every shop channel.

The browser test exercises the browser's actual cookie/CORS/CSRF behavior, the API and PostgreSQL.
That catches integration mistakes that a Python TestClient cannot, such as forgetting
`credentials: 'include'`. It uses a separate test database and loopback ports 13001/18001. The
one-time credential stays in memory; traces are disabled to avoid recording credentials/cookies.

### 11. What changed when analytics became executable

The backend's responsibilities remain data ownership, database consistency and action authorization.
The new analytics entry point consumes the authorized snapshot and returns ordinary JSON. It does
not query PostgreSQL or change campaigns. The backend checks the response schema before the browser
receives it. Forecasting is a weekday baseline with explicit coverage requirements; evaluation
withholds later dates from training. Default summaries need no API key and render verified amounts.
An optional provider can select a vetted wording style, but cannot replace the numerical facts.

### 12. Accounts: password hashing and revocable sessions

Passwords use Argon2id, a memory-hard one-way hash. Encryption would allow a stolen decryption key
to reveal every password; ordinary fast hashing would make guessing cheaper. Each hash stores
its salt and parameters. Password work has bounded concurrency and account attempts use shared
PostgreSQL rate buckets. Email verification and recovery use random expiring, hashed single-use
tokens. Resetting a password revokes existing sessions in the same transaction.

The browser receives an opaque HttpOnly cookie. Compared with browser-stored JWTs, this keeps
the credential out of JavaScript and makes logout/reset revocation immediate at the database.
Mutation requests also need the readable CSRF proof and exact Origin. These controls serve
different purposes: authentication identifies the session; CSRF/origin checks protect its use.

### 13. Credit is a ledger, and collections are a different measure

A ₹400 credit sale records ₹400 owed and no collected payment. A ₹100 repayment adds ₹100 to
collections and leaves ₹300 owed. Recording the credit sale itself as a successful payment would
count money before receipt, then count it again on repayment.

Charges and repayments are immutable entries. A correction adds an opposite reversal instead of
rewriting history. The database rejects updates/deletes even if a future route is written badly.
Repayments allocate to the earliest due charges when calculating overdue balances. Acknowledging
a charge means the customer reviewed it; it does not reduce debt. Private customer links grant
access to one customer's ledger and acknowledgement actions, without a merchant session.

Sale voids reverse their linked accounting and restock together. Generic ledger reversal refuses
a linked sale charge so these related records cannot diverge. Idempotency keys bind an operation
to its input fingerprint; retrying the same body returns the saved result, while changing that
body under the same key returns a conflict. Refresh reads current state after a replay.

### 14. Historical cost and safe offer arithmetic

Each sale line stores the product name, quantity, price and cost used at sale time. Reading today's
catalog cost for an old sale would silently rewrite past profit. Gross profit is sale revenue
minus recorded product cost; it excludes rent, wages and taxes. Missing cost stays unknown.

For a ₹400 item with ₹320 cost, a ₹50 discount leaves ₹350 revenue and ₹30 gross profit. That is
about 8.57% margin, which fails a 20% minimum. The backend checks `(revenue - cost) * 10000 >=
minimum_margin_bps * revenue` using integers, avoiding floating-point boundary errors. A language
model cannot approve or override this decision. Rules can be compared deterministically; draft,
approval and activation remain separate. Price/cost edits invalidate an approved product version.

Loyalty redemptions use the same known-cost and minimum-margin checks. Voiding an earning sale
after its points were spent can leave a negative point ledger; available points stay zero until
the balance is earned back. Reversing history must not create another spending opportunity.

### 15. Why a database outbox rather than sending email inside a route

A route commits the business action and encrypted mail entry together. This avoids reporting a
successful sale/account action while losing its notification. A separate worker handles slow SMTP
and retries. A broker such as Celery/Redis could scale work distribution, but PostgreSQL row locks
and durable rows are sufficient for this MVP and avoid another operated service.

SMTP has no universal idempotency API, so we document at-least-once delivery and stable Message-IDs
rather than claiming exactly-once mail. Consent/email/cooldown checks run again before marketing
delivery because a customer can opt out after a campaign is queued. Preview mode never sends.

### 16. Production preparation is different from deployment evidence

Migrations run with an owner role; the app uses a role that cannot own tables or rewrite financial
history. HTTPS termination belongs at the proxy. Browser script nonces reduce script injection
opportunities; they require dynamic rendering so cached HTML does not reuse a nonce. Secrets stay
out of NEXT_PUBLIC variables and source control. Backups are encrypted and restored into a new
disposable database during verification. A backup file alone does not prove recovery works.

These files and local tests prepare deployment. Actual TLS, SMTP delivery, monitoring and remote
backup operation still need evidence from the future hosting environment.

### 17. Customer insights: rules, not a black box

Insights turn a shop's own sales and credit ledger into groups (best customers, not seen recently), a
"not seen for N days" note and a payment-behaviour guide. The rules live in
`analytics/merchantmind_analytics/insights/` as pure functions: the same input always gives the
same answer, so every result can be explained in the customer's own numbers and tested without a
database. The API layer (`services/insights.py`) only loads the merchant's rows with one grouped query,
calls those functions and shapes the response; the merchant ID always comes from the session.

Thresholds are starting policy, not validated predictions, so responses carry `model_version` and a
"provisional" flag when few customers have bought. The payment indicator is advisory: it never blocks a
sale, never leaves the shop and is not a credit-bureau score. Consent is a separate append-only record per
channel (latest row wins), so a revoke adds a row instead of erasing history, and `can_message_email` is
true only when the latest email consent is GRANTED.
