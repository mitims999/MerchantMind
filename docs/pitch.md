# MerchantMind — Formal Project Proposal

## Executive summary

MerchantMind is a focused operating workspace for independent shops and small
retailers. It brings daily sales recording, product and stock tracking,
customer relationships, credit collection, loyalty, offers, and business
insights into one calm, mobile-friendly workflow.

The product is designed around a simple promise: a shop owner should be able to
record what happened in the shop in seconds and understand what to do next
without needing accounting expertise. MerchantMind is a record-keeping and
decision-support product; it does not process or hold customer payments.

## The problem

Small shops commonly spread their operational information across notebooks,
spreadsheets, messaging apps, and memory. This creates four recurring costs:

1. Sales and collections are recorded inconsistently, making the day's position
   difficult to trust.
2. Stock and pricing become stale because updating them requires a separate
   workflow.
3. Credit customers are hard to follow up with, while repayment history is
   difficult to reconstruct.
4. Useful patterns—repeat customers, churn risk, product movement, and cash
   collection trends—remain invisible until it is too late.

Existing business software often assumes a larger team, formal accounting
processes, or reliable desktop access. MerchantMind starts with the reality of
an owner-operated shop.

## Product vision

MerchantMind will become the trusted daily control panel for a small shop:

- **Fast capture:** record a paid or credit sale without leaving the sales
  workflow.
- **One source of truth:** connect products, customers, stock, credit, and
  collections to the same merchant workspace.
- **Actionable clarity:** turn recorded history into understandable summaries,
  trends, and follow-up suggestions.
- **Respectful by default:** keep sample data visibly separate from a shop's
  saved records, explain simulated features, and make marketing consent
  explicit.
- **Accessible growth:** provide a useful core experience before requiring
  integrations, specialist training, or a large operational budget.

## Target users

The primary user is an owner or trusted operator of an Indian neighborhood
shop, such as a kirana, specialty retailer, or small service counter. The first
release prioritizes one merchant and a small team rather than enterprise
hierarchies. The interface uses plain language, INR formatting, and Asia/
Kolkata-friendly defaults while keeping the domain model extensible.

## Core experience

### 1. A clear first step

The landing page explains the product, demonstrates the main workflow, and
offers two explicit paths: explore isolated sample data or create/sign in to a
real shop workspace. This distinction prevents demo records from being
mistaken for business records.

### 2. A daily workspace

The dashboard provides the day's orientation: collections, successful payments,
average payment, recent activity, and prominent actions such as Record a sale,
Manage products, View customers, and Credit ledger. The visual system uses a
confident forest-green foundation with restrained soft-gold accents for
attention and progress.

### 3. Sales without page switching

The sales flow supports searchable customers and products, inline creation when
an item is missing, a basket editor, paid or credit payment paths, and clear
validation. A credit sale requires a customer so the balance remains
attributable. Idempotency and retry behavior protect against accidental
duplicate submissions.

### 4. Customers and credit

Customer profiles connect contact details, purchase history, consent state, and
outstanding credit. Repayments can be recorded from the credit ledger, with the
remaining balance and transaction history visible after each action.

### 5. Products and stock

Products hold selling price, optional unit cost, SKU, availability, and optional
stock tracking. Historical sales retain their recorded price so later catalog
changes do not rewrite history.

### 6. Growth and insight

Loyalty, offers, campaigns, retention views, reports, forecasts, and customer
insights extend the same operational records. The product explains what a
metric means and distinguishes recorded collections from revenue, profit, or
external payment settlement.

## Demonstration journey

The recommended product demonstration is deliberately short:

1. Open the landing page and choose the sample workspace to see the product
   safely.
2. Switch to the authenticated shop workspace and review the dashboard.
3. Add a product and customer from their workspace cards.
4. Record a paid sale and a credit sale directly from Sales.
5. Open Credit ledger, record a repayment, and return to the dashboard.
6. Review a report or insight, including its definition and limitations.

This journey demonstrates the product's central loop: **capture → understand →
follow up**.

## Trust, safety, and product boundaries

MerchantMind must remain honest about what it does. Campaign rewards and the
payment simulator are simulations. Local email previews are development-only
until an external email provider is intentionally configured. Analytics are
decision support, not financial, lending, or medical advice. Marketing
messages require recorded consent, and a contact change must not silently carry
old consent to a new address.

The application must retain merchant scoping on every data access path, keep
append-only financial and consent records where required, and provide clear
error states instead of silently losing a sale.

## Technical approach

- **Frontend:** Next.js/React with a shared component system, responsive
  workspace shell, typed API client, and unit/browser coverage.
- **Backend:** FastAPI services with explicit schemas, service boundaries,
  background-worker hooks, and Alembic migrations.
- **Data:** PostgreSQL through Supabase for the hosted database direction;
  local development uses environment-based configuration and isolated sample
  data.
- **Analytics:** a tested Python analytics package for metrics, segments,
  forecasts, summaries, and recommendations with deterministic fallbacks.
- **Quality:** contract export checks, formatting/linting, unit tests, browser
  journeys, migration checks, and read-only query-plan review.

## Current implementation status

### Working now

- Authenticated merchant registration, email verification, and sign-in flow.
- Separate sample/demo and authenticated shop workspaces.
- Dashboard, sales, products, customers, credit ledger, loyalty, offers,
  insights, reports, and settings routes.
- Inline customer/product creation in sales to reduce page switching.
- Paid sales, credit sales, repayments, stock updates, and collection totals.
- Consent recording and revocation behavior for contact changes.
- Supabase/PostgreSQL schema and the `d3_insights_consent` migration.
- Green-and-gold visual direction, responsive shell, landing page, and shared
  UI components.
- Automated frontend, backend, analytics, contract, and browser test suites
  for the covered paths.

### In progress or not yet production-ready

- A disposable PostgreSQL database ending in `_test` is still required to run
  the database-backed test set, migration execution checks, and full drift
  verification. The non-database suite passes; database tests must not be
  described as passed while they are skipped.
- Full live browser journeys against an intentionally seeded test database
  need to be run and recorded.
- The latest local frontend improvements need a separate, reviewed daily
  publication before they become part of the shared remote history.
- Deployment, production secrets, backups, monitoring, external SMTP, and
  operational runbooks remain deliberately deferred.

## Delivery plan

### Phase 0 — verification baseline

Create the isolated Supabase/PostgreSQL test database, execute all migrations,
run the complete backend and browser suites, inspect query plans, and document
the reproducible commands. This is the release gate for database-backed work.

### Phase 1 — workflow hardening

Finish the authenticated onboarding journey, inline sales edge cases, empty and
error states, keyboard/accessibility review, mobile layouts, import/export
review, and recovery behavior for interrupted requests.

### Phase 2 — operational readiness

Choose hosting, configure production Supabase policies and backups, add
observability, define external email delivery, rotate secrets safely, and
publish a support/runbook checklist. Keep deployment changes separate from
local development configuration.

### Phase 3 — responsible growth

Add role-based access for teams, recurring reminders, richer imports, localized
language support, and opt-in integrations only after the core workflow is
stable and measurable.

## Success measures

The first release should be judged by behavior rather than feature count:

- A new merchant can understand the sample-versus-shop distinction without
  help.
- A sale can be recorded accurately in under a minute, including when the
  customer or product is new.
- A credit balance and repayment history can be explained from the ledger.
- Dashboard numbers reconcile with underlying records and definitions.
- No test or production flow crosses merchant boundaries or leaks secrets.
- The team can reproduce migrations, tests, backups, and recovery steps.

## Key decisions still needed

Before public launch, the project should decide on pricing and packaging,
hosting region, production authentication/email provider, team roles, backup
retention, supported languages, customer-data export/deletion policy, and the
first support channel. These are product decisions, not assumptions to hide in
the implementation.

## Closing proposal

MerchantMind is a practical, focused product with a clear wedge: make the
everyday records of a small shop reliable, understandable, and useful. The
foundation already covers the core merchant loop. The next investment should
be verification and operational hardening, followed by the smallest set of
team and growth features that preserve speed and trust.

The proposed launch position is therefore: **a calm, transparent shop
workspace that helps independent merchants know what happened today and what
deserves attention next.**
