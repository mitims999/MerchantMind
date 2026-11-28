# Project status and handoff

Updated 28 November 2026. This is the single source of project status and remaining work.

## Scope

MerchantMind records shop sales, collections, customer credit and repayments. It includes customers
and confirmed consent, inventory, reviewed offers, loyalty, retention drafts, simulated campaigns,
analytics, forecasts and English/Hindi summaries. It does not process payments. Deployment, external
mail delivery and new integrations are outside the current local MVP scope.

## Verification

| Check | Latest result |
| --- | --- |
| Python: backend, analytics, contracts | 130 passed, 59 database tests skipped |
| Frontend unit tests | 31 passed, including product/customer workflow regressions |
| TypeScript | Passed for the updated frontend |
| Frontend lint | 0 errors, 24 warnings; lint cap reduced from 26 to 24 |
| Optimized frontend and browser UI checks | 9 passed: seven demo journeys and two commerce UI fixtures, no PostgreSQL |
| Browser launcher guards | 2 passed |
| Ruff and generated contracts | Claude reported passing, no contract drift |
| Alembic | One head: d3_insights_consent; offline SQL rendered, not executed |
| Database migrations, schema drift, query plans and live browser journeys | Not run; PostgreSQL setup deferred by the user |

Codex independently confirmed the Python counts. Claude's initial unidentified cold-run failure did
not recur in five Claude reruns or the Codex run; its cause is unknown. The two earlier validation
failures and DLL-blocker notes are obsolete: psycopg 3.3.8 loads binary libpq 18.0.4 normally.

Changing an opted-in customer's email now appends a REVOKED/CONTACT_CHANGE consent record, clears
legacy opt-in state and invalidates old private links. Its new regression test is one of the 59
skipped database tests. No API schema or generated frontend contract changed.

## Next work

Installation and configuration are postponed at the user's request. Continue source, usability and
non-database verification work now. When setup is resumed:

1. Configure PostgreSQL with separate development and disposable test databases; the latter must end
   in `_test`. Put private URLs only in ignored `.env`.
2. Run the safe connection check, apply migrations to the test database, run the full Python suite,
   check Alembic schema drift and representative insights query plans.
3. Stop destructive Python database tests before running `npm run test:live`; never overlap them.
4. Run live browser journeys in development and production mode and record real results.

Claude's backend pass is complete except for database verification. Codex handles frontend work,
local browser journeys and final integration. Report generated API changes before editing clients.

## Working rules

- Preserve source, private data, existing staged work and Git history. Never reset or clean the tree.
- One meaningful commit per day, authored only by Miti shah <mitims999@gmail.com>. Do not commit or
  push without the user's instruction. The user explicitly authorised two commits on 28 November
  for scripts/ and docs/. Daily publishing adds folders without deleting or replacing remote content.
- Local main and the staged reorganisation have a different history from GitHub main. Use an isolated
  checkout based on current origin/main for future daily publication; do not force-push.
- Never print passwords, keys or .env contents. Tests truncate tables and may target only *_test.
- No Docker/WSL installs, Windows security changes, deployment or external messaging.
- No padding commits, broad dependency upgrades or unsupported accuracy claims.

## Product limits

- Merchant-entered records are not bank verification or necessarily complete shop activity.
- Simulated payments/rewards never move money. Do not import a manually recorded payment again.
- Gross profit uses known recorded product costs; it excludes overheads and taxes. Missing cost stays
  unknown. Editing current prices never changes old sale snapshots.
- Loyalty earns on immediately paid sales, not later credit repayments. Voids reverse points; a negative
  balance is shown as zero available until earned back.
- Retention and due-reminder batches are limited to 100 customers. SMTP delivery is at-least-once and
  remains unverified; preview mode sends nothing.
- Forecasts need declared complete-day coverage. The weekday baseline has no prediction intervals or
  measured uplift advantage. Churn evidence ties the simple baseline; explainability is the benefit.
- Payment-behaviour indicators use one shop's records only, are advisory, and are not bureau scores.
  No cross-merchant/lender sharing, minors filter, real merchant validation or native Hindi review.
- No measured load capacity, operational deployment verification or externally delivered SMTP test.

## Repository maintenance

Source remains organised into frontend/, backend/, analytics/, contracts/, scripts/, tests/ and data/.
Documentation is consolidated under docs/: setup, architecture (including the backend walkthrough),
API contracts, analytics methodology, this status file and supporting research. Research citations
are retained in research/source-notes.md; the benchmark generator writes research/churn-benchmark.md.
Obsolete handoff prompts and duplicate context documents have been removed after consolidation.

Current source improvements: inventory/customer pages now have loading and error states, retries,
empty-state guidance, cancel-edit controls and accessible pagination. Private customer-link and
marketing actions are grouped separately. Shared list loading ignores stale responses and keeps
successful mutations separate from failed list refreshes. The obsolete macOS environment was removed;
the active Windows environment, installed dependencies, datasets and private settings are preserved.
Documentation was reduced from 13 files to eight by consolidation, with all research citations kept.

## Publication checkpoint (28 November 2026)

GitHub main already contains README.md, analytics/ (21 November), frontend/ (25 November), backend/
(26 November) and contracts/ (27 November). The two authorised additions for 28 November are scripts/
and this docs/ directory. These additions preserve existing repository files; later frontend and
workspace improvements remain local until their own authorised publication.

The script checks passed lint and formatting, generated contracts match the backend, and all eight
contract/example tests passed on 28 November. Database setup and verification remain deferred.
