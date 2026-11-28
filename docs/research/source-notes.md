# Research source notes

Supporting material retained from the original research. These notes are historical evidence,
not a statement that every proposed feature is implemented or that legal requirements are current.
See [the synthesis](merchant-segmentation-credit-scoring.md) for the overall findings.

<!-- Original source: credit-scoring-ledger.md -->
## Ledger-only behavioural credit risk scoring for small merchants (udhaar/khata)

Method note: about 15 searches/fetches. Evidence is thin on primary khatabook-vendor documentation and on peer-reviewed work about ledger-only scoring; much is vendor or practitioner material. Gaps are flagged explicitly.

### 1. How khata/ledger apps and trade-credit guides handle customer risk and credit limits

#### Takeaway
Khata apps mainly expose records, reminders and (in Vyapar/Tally/Zoho) a manual per-party credit limit with a soft warning. I found no evidence that Khatabook or OkCredit compute a behavioural score or auto-suggested limit; OkCredit explicitly positions itself as trust-based with no credit score. A deterministic, explainable score plus conservative suggested limit would therefore go beyond typical app features, and sits closest to trade-credit practice (start low, raise on proven payment, review).

#### Cited Findings
- OkCredit's 2021 annual report describes its model as trust-based with risk borne by the merchant and "no algos, no credit score" (as summarised by search tool; verify wording in the PDF) — [OkCredit Annual Report 2021](https://okcredit.in/assets/OkCredit_Annual_Report_2021.pdf)
- OkCredit flow: record credit, notify customer, automatic reminders, pay-on-the-spot link; Y Combinator profile lists tracking credit given, monitoring credit limit, reminders — [YC OkCredit](https://www.ycombinator.com/companies/okcredit), [Medium/OkCredit](https://medium.com/okcredit/record-remind-and-payments-a-full-stack-model-that-ticks-all-the-right-boxes-for-merchants-7a465b01f418)
- Khatabook: auto-reminders via WhatsApp/SMS (help portal page "Auto Reminder Feature"); no official per-customer credit-limit help article found; one third-party guide says no public API — [Khatabook help portal](https://sites.google.com/khatabook.com/bizahelpportal/auto-reminder), [G2](https://www.g2.com/products/khatabook/reviews)
- Vyapar: per-party custom credit limit under "Credit & Balance"; invoice screen shows available limit and outstanding, warns when a bill exceeds it (soft, user can proceed); payment restores available credit; bulk reminders list parties with outstanding — [Vyapar video](https://vyaparapp.in/videos/set-credit-limit-for-customer), [Vyapar reminders](https://vyaparapp.in/guides/how-to-send-payment-reminders-in-vyapar)
- Tally: credit limit on Sundry Debtor ledgers; error at voucher acceptance if exceeded, with override option — [Tally help](https://help.tallysolutions.com/article/te9rel65/Advanced_Features/Advanced_Accounting_Features/Credit_Limits.htm). Zoho Books: per-customer limit — [Zoho](https://www.zoho.com/invoice/help/contacts/customer-credit-limit.html)
- A Khatabook-affiliated blog "Trust Score" guide lists only three informal factors: payment history (does customer pay at start of month), volume pattern (frequent small vs rare large), communication/responsiveness; no weights or formula — [blog](https://byajkhatabook.blogspot.com/2025/11/what-is-credit-score-and-why-does-it.html) (low-authority source)
- Field evidence: LBS study of ~200 store owners: ~12% of customers get store credit in a month but generate >30% of revenue; 78% of them shop only at that store; after repayment the chance of a further owner-funded loan rose from ~17% to ~70%; only about half of owners kept written records; credit allocation showed caste/religion disparities even after controls — [LBS Wheeler blog](https://wheelerblog.london.edu/between-trust-and-trade-on-informal-credit-networks-in-india-2/)
- Shopkeepers in field accounts extend credit to few regulars who pay at the start of each month — [D91 Labs](https://medium.com/91-labs/5-harish-geeta-kirana-chronicles-9929b7ff52d0)
- Trade-credit guidance (D&B): limits often ~10% of borrower net worth (called conservative), trade references, DSO >45 days flags cash-flow issue; review limits regularly — [D&B](https://www.dnb.com/en-us/smb/resources/credit-scores/how-to-set-business-credit-limits.html)
- Other trade-credit guides: inputs are payment history, invoice frequency, average order value; start new customers low and raise as they prove reliable; lower when standing weakens; own cash capacity sets the ceiling — [Chaser](https://chaserhq.com/blog/a-guide-to-setting-credit-limits), [Bectran](https://www.bectran.com/blog/credit-tightrope-smb-guide), [Capitalise](https://capitalise.com/gb/insights/business-credit-scores/how-to-set-trade-credit-limits)

#### Inferences
- The proposed feature set (FIFO ageing, on-time ratio, avg days late, overdue, disputes, tenure, balance vs limit) maps onto what the practitioner sources call payment history, volume pattern and responsiveness; it is a formalisation of how shopkeepers already reason.
- Fairness note: since informal allocation shows religion/caste bias, a transparent ledger-only score using no demographic inputs is a defensible improvement, but should be audited for proxy effects (e.g. tenure penalising newer customers).
- Soft warning (Vyapar-style) rather than hard block is the industry norm; suggest the limit be advisory.

#### Gaps
- No primary documentation of any Khatabook/OkCredit/Pagarbook scoring or auto-limit feature; Pagarbook returned nothing. Recent (2025-26) product launches may be missed.
- No published data on how kirana owners actually size limits.

### 2. Behavioural/scorecard variables for thin-file credit; which are most predictive

#### Takeaway
Days-past-due buckets and roll rates are standard in lending and are the best-established behavioural signals, but I found no rigorous public evidence ranking payment-ratio vs avg-days-late vs tenure for ledger-only merchant data. Published alt-data predictive evidence is mostly phone/mobile-money data, not ledgers. Treat weights as expert-set and calibrate later.

#### Cited Findings
- Indian lender classification: SMA-0 up to 30 days overdue, SMA-1 31-60, SMA-2 61-90, NPA >90; classified at day-end; cleared before 90 days means not NPA (secondary lender education documents, not RBI primary text; NBFC rules may differ) — [IDBI](https://www.idbi.bank.in/pdf/Consumer-Education-on-SMA-NPA.pdf), [Mintifi policy](https://mintifi.com/pdf/2026/Asset_Classification_and_Overdue_Policy.pdf)
- Roll rate = share of accounts moving from one DPD bucket to the next; rising early-stage roll rates described as leading indicator of charge-offs (vendor/industry commentary, not peer reviewed) — [dotData](https://dotdata.com/blog/early-stage-delinquency-roll-rate-in-subprime-lending/)
- A 2024 Philippine MFI study using Markov transition matrices found the full-loan-term model beat models built on only first 8/12/17 weeks, i.e. early behaviour alone was weaker; authors note limited microfinance research — [World Scientific](https://worldscientific.com/doi/abs/10.1142/S2424786324430011)
- Björkegren and Grissen (World Bank Econ Review): phone metadata (~5,500 indicators) predicts repayment; M-Shwari used a simple mobile-money-usage rule, 68+ digital credit products followed — [arXiv](https://arxiv.org/pdf/1712.05840), [World Bank](https://documents1.worldbank.org/curated/en/811881575657172759/pdf/Behavior-Revealed-in-Mobile-Phone-Usage-Predicts-Credit-Repayment.pdf)
- Vendor material warns seemingly harmless alternative variables can proxy protected traits; governance matters more than data — [TCS white paper](https://www.tcs.com/what-we-do/industries/banking/white-paper/alternative-data-better-credit-decisions-thin-file-customers)

#### Inferences
- Use DPD buckets aligned to 30/60/90 for overdue ageing; it matches Indian lender vocabulary and makes thresholds explainable. Consider a "worst current ageing bucket" feature plus a "rolled from <=30 to >30" flag as a cheap roll-rate proxy.
- Current overdue (and its age) is likely a stronger and fresher signal than historical average days late; weight current state above history (inference, not tested).
- Avg days late should be amount-weighted and capped (e.g. 90) so one old charge does not dominate; consider recency weighting (last 90 days) since full-history models did better in the MFI study but ledgers change quickly.

#### Gaps
- No public study of ledger-only (udhaar) scoring predictive power; no ranking of variable importance for this setting. CGAP-specific publication not retrieved.

### 3. Is "largest repaid charge x multiple" a reasonable limit rule? Alternatives

#### Takeaway
It is a reasonable, conservative "proven capacity" heuristic: it anchors to demonstrated ability to clear a ticket of that size and only grows with repayment. I found no published source for the specific 1.5x rule, so the multiplier is a policy choice; pair it with exposure caps and the score band.

#### Cited Findings
- Trade-credit practice: start new customers low, raise on proven reliability, reduce when standing weakens; limit is ceiling on what can be owed at once and capped by the creditor's own capacity — [Chaser](https://chaserhq.com/blog/a-guide-to-setting-credit-limits), [Bectran](https://www.bectran.com/blog/credit-tightrope-smb-guide)
- Alternative anchors in the literature: ~10% of net worth (D&B), average of references' limits, order size and buying pattern (small frequent orders need small limits) — [D&B](https://www.dnb.com/en-us/smb/resources/credit-scores/how-to-set-business-credit-limits.html), [Capitalise](https://capitalise.com/gb/insights/business-credit-scores/how-to-set-trade-credit-limits)
- Allianz Trade also publishes guidance on understanding limits (not read in detail) — [Allianz](https://www.allianz-trade.com/en_global/news-insights/business-tips-and-trade-advice/understanding-b2b-customer-credit-limits.html)

#### Inferences
- Suggested hardening: limit = min(1.5 x largest fully repaid charge, k x median monthly purchase value, merchant exposure cap e.g. x% of merchant's total outstanding or monthly sales); set to 0/frozen when HIGH band or overdue > 60 days; allow increases at most in steps; floor at some minimal amount only with MEDIUM or better.
- Largest-charge anchor weakness: one outlier large repaid charge inflates the limit; use the largest of repaid charges within last 12 months or the 2nd largest / a high percentile once >=5 repaid charges exist. Also ignore charges repaid late by > 30 days, or charges later reversed.
- Cold start: no repaid charge means a small merchant-configured starter limit, labelled as such, not as a scored limit.
- Income/spend-based limits are impractical here (no income data); average monthly spend from the ledger is the available proxy.

#### Gaps
- No source validating 1.5x or any multiplier; no published loss data for udhaar limits.

### 4. Minimum data thresholds, reversals/disputes, avoiding false precision

#### Takeaway
No regulatory or standard minimum exists for behavioural scores; practitioner literature says thin data needs expert/hybrid methods and added conservatism. Hence an INSUFFICIENT_DATA band with explicit minimum counts and coarse outputs is the right design; thresholds below are proposals.

#### Cited Findings
- Practitioner heuristics (not standards): statistical scorecards struggle below ~150 bads; effective sample size ~4x smaller class; expert ranking with min ~20 cases per bucket; with scarce data use expert/hybrid with external calibration — [Edinburgh CRC](https://www.crc.business-school.ed.ac.uk/sites/crc/files/2023-10/lucas-alan.pdf), [S&P Global](https://www.spglobal.com/market-intelligence/en/news-insights/research/2025/08/shadow-rating-models-a-smarter-path-through-sparse-data), [Brex](https://medium.com/brexeng/building-credit-rating-systems-with-scarce-data-4d81890eba9d)
- RBI draft Model Risk Management guidance (2026, draft/consultation): higher explainability expected where models materially drive customer decisions; compensating controls (tighter validation, usage limits, monitoring) where full explainability is infeasible; no numeric bias thresholds — [Vinod Kothari](https://vinodkothari.com/2026/06/rbi-draft-model-risk-management-guidelines-2026/), [RBI draft](https://www.rbi.org.in/Scripts/bs_viewcontent.aspx?Id=5089). Note: applies to regulated entities, not necessarily a merchant tool.
- Secondary source says RBI Fair Practices Code requires communicating loan rejection reasons in writing (unverified against primary text) — [AM Legals](https://amlegals.com/ai-credit-scoring-in-india-data-privacy-explainability-and-algorithmic-fairness-under-the-dpdpa/)

#### Inferences
- Proposed INSUFFICIENT_DATA gate: require >= 3 completed (fully matched) charges AND >= 30-60 days of tenure; below that show "Not enough history" with counts. Optionally a "provisional" flag at 3-5 charges. (Judgment, not sourced.)
- Show score in coarse steps (e.g. nearest 5 or bands only) and display basis counts ("based on 6 charges"); avoid decimals; add widening-uncertainty note when n small. Could use shrinkage: on-time ratio = (on_time + a)/(n + a + b) with a prior (e.g. 2 on-time, 1 late) so 1/1 on-time does not equal 100%.
- Disputes: exclude disputed amounts from overdue and avg-days-late until resolved, but surface count/amount of open disputes as a separate reason code and cap band at MEDIUM if disputes are a high share; resolved-in-merchant's-favour charges re-enter ageing from original due date; resolved-in-customer's-favour are voided. Because disputes are merchant-entered, keep weight modest to avoid gaming (inference).
- Reversals: model as negative entries linked to original charge (reduce charge, not credited as "repayment"); a reversed repayment re-opens the matched charges and rerun FIFO deterministically from full event log, so score is reproducible. Do not count voided/reversed charges as "repaid" for the limit anchor.
- Determinism: compute from an immutable event log with a stated as-of date; store inputs and version of rules with each score.

#### Gaps
- No source on handling disputes/reversals in khata apps; design above is reasoned, not cited. No Indian regulatory minimum-data rule found.

### 5. Score-to-reason-code design for explainability

#### Takeaway
Sources found are regulatory-governance level only; no standard reason-code taxonomy located. Use a points-based additive scorecard where each factor's shortfall from max points is directly the reason ranking.

#### Cited Findings
- RBI draft MRM guidance ties explainability tier to materiality; credit underwriting treated as material — [Vinod Kothari](https://vinodkothari.com/2026/06/rbi-draft-model-risk-management-guidelines-2026/)
- Khatabook-affiliated trust-score guide frames explanation in human terms (pays at month start, borrows small/often, responds) — [blog](https://byajkhatabook.blogspot.com/2025/11/what-is-credit-score-and-why-does-it.html)

#### Inferences
- Additive points per factor (e.g. on-time ratio 0-35, current overdue ageing 0-30, avg days late 0-15, disputes 0-10, tenure/volume 0-5, balance vs limit 0-5; example weights are illustrative). Return top 2-3 factors with largest point loss as reason codes, e.g. OVERDUE_OVER_30D, LOW_ONTIME_RATIO, HIGH_AVG_DAYS_LATE, OPEN_DISPUTES, NEAR_OR_OVER_LIMIT, SHORT_HISTORY, LIMITED_REPAYMENT_HISTORY; also positive codes (CLEAN_REPAYMENT_RECORD).
- Hard overrides should be reason codes too (e.g. overdue > 90 days forces HIGH regardless of score) and stated as such.
- Each reason carries the plain-language sentence with the underlying number ("2 charges totalling Rs 1,200 are 45 days overdue"), the as-of date, and the rule version.
- Bands: LOW >=70, MEDIUM 40-69, HIGH <40 are placeholders; validate by back-testing on actual MerchantMind ledgers (share of later 60+ DPD per band) once data exists. Add a monotonicity check and a boundary buffer to avoid band flicker.
- Add a merchant-facing disclaimer that the score reflects this merchant's ledger only and is advisory; allow customer-visible explanation to support fair-treatment expectations.

#### Gaps
- No standard reason-code taxonomy for non-bank informal credit found; no calibration data to set weights or cut-offs.


<!-- Original source: implementation-ux.md -->
## Implementation and UX best practices for customer-insight metrics (segments, churn, credit risk) in a multi-tenant PostgreSQL + FastAPI SaaS for small-shop owners

Evidence quality note: web search returned mostly secondary and vendor/blog sources for engineering topics; PostgreSQL docs were read directly. Items from my own background knowledge (not sourced) are placed under Inferences, not Cited Findings.

### 1. When to compute on demand vs materialized views/snapshots; SQL patterns (LAG gaps, FIFO allocation); performance at tens of thousands of rows per tenant

#### Takeaway
On-demand SQL aggregates are a defensible v1 for tens of thousands of rows per tenant as long as every query is tenant-scoped and served by a composite index; materialized views or snapshot tables only become necessary when staleness is acceptable AND query cost or history requirements (trend over time, backtesting) demand it. Window functions (LAG, running SUM) cover inter-purchase gaps and FIFO allocation in pure SQL; no source gave benchmarks, so performance claims must be verified with EXPLAIN ANALYZE on synthetic data.

#### Cited Findings
- Window functions compute across related rows without collapsing them; they run after WHERE/GROUP BY/HAVING, are allowed only in SELECT list and ORDER BY, and to filter on a window result you must wrap the query in a sub-select/CTE. — [PostgreSQL 16 tutorial: window functions](https://www.postgresql.org/docs/16/tutorial-window.html)
- PARTITION BY splits rows per group (use per customer); ORDER BY inside OVER sets processing order; with ORDER BY the default frame is "start of partition through current row plus peers", so ties share the same running sum. — [PostgreSQL 16 tutorial: window functions](https://www.postgresql.org/docs/16/tutorial-window.html)
- lag(value[, offset[, default]]) returns the value from a preceding row in the partition, NULL for the first row (page itself does not document LAG; fetch summarizer cited general PG knowledge; verify in docs section 9.22). Add a unique tiebreaker (e.g. id) to the window ORDER BY for determinism. — [PostgreSQL 16 tutorial: window functions](https://www.postgresql.org/docs/16/tutorial-window.html)
- Materialized view data "is not always current; yet sometimes current data is not needed"; it is refreshed with REFRESH MATERIALIZED VIEW (nightly job in the docs example), queries read stored data like a table, and it cannot be updated directly. — [PostgreSQL 16: Materialized Views](https://www.postgresql.org/docs/16/rules-materializedviews.html)
- Index-only scans: B-tree always supports them; query must reference only indexed columns; they only help if the visibility map bits are set (mostly unchanging rows); INCLUDE adds non-key payload columns to a B-tree index but wide payloads bloat the index. — [PostgreSQL 16: Index-Only Scans and Covering Indexes](https://www.postgresql.org/docs/16/indexes-index-only-scans.html)
- FIFO running-total approach for matching receipts/payments to items uses SUM(...) OVER (PARTITION BY key ORDER BY date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW); the explicit ROWS frame avoids the RANGE/peer default. — [Red Gate: FIFO stock inventory with window functions](https://www.red-gate.com/simple-talk/databases/sql-server/t-sql-window-function-speed-phreakery-the-fifo-stock-inventory-problem/) (SQL Server article; pattern transfers to PostgreSQL)
- BG/NBD (Fader/Hardie/Lee) is the standard non-contractual "alive" model, using only recency/frequency; in PyMC-Marketing every one-purchase customer gets P(alive)=1, so Pareto/NBD is suggested if non-repeaters matter. — [PyMC-Marketing CLV quickstart](https://pymc-marketing.readthedocs.io/en/stable/notebooks/clv/clv_quickstart.html)

#### Inferences
- FIFO allocation in SQL (my synthesis, unsourced as a ready recipe): per customer, compute cumulative charges with SUM(amount) OVER (PARTITION BY customer_id ORDER BY created_at, id ROWS UNBOUNDED PRECEDING); running_before = cum - amount; total_paid = SUM(payments) per customer; allocated = GREATEST(0, LEAST(amount, total_paid - running_before)); outstanding = amount - allocated; age of each unpaid charge = today - created_at. This is a single pass, O(n log n) from the sort, and equals FIFO exactly when payments are fungible and non-timed. It does NOT reproduce "payment applied only to charges existing at payment time" or explicit payment-to-bill links; if the product ever allows targeted settlement, use Python on fetched rows. Because the SQL and Python versions must agree, keep one as the reference in the pure-Python package and add a differential test (Hypothesis) between them.
- Bound all on-demand queries by merchant_id first; with index (merchant_id, customer_id, created_at) the planner can do per-merchant index range scans and feed LAG/ROW windows pre-sorted. Consider INCLUDE (total_amount) or similar only if EXPLAIN shows heap fetches dominating; INCLUDE adds write cost and is only beneficial with a well-vacuumed table.
- Rule of thumb (unsourced, verify): tens of thousands of sales rows per merchant aggregated by customer is typically tens to low hundreds of ms in PostgreSQL with a suitable index; the risk is the largest tenant and unpaginated "all customers" scoring. Mitigate with pagination, a statement_timeout, and EXPLAIN ANALYZE on a synthetic 10x-largest-tenant dataset before launch.
- Move to materialized view/snapshot when: (a) p95 exceeds a latency budget (e.g. 300-500 ms) for a dashboard load, (b) you need point-in-time history (to backtest or show "was at risk last month") which on-demand recomputation cannot reproduce after data edits, or (c) cross-tenant benchmarks are wanted. Materialized views are global per view (not per tenant) and cannot be RLS-protected, so a per-tenant MV needs a merchant_id column plus filtered access; snapshot tables written by a nightly job (one row per merchant, customer, as_of_date, with model_version and inputs) are the better v2 as they enable backtests. Keeping "no new tables in v1" is reasonable but note it forecloses honest backtesting from the product's own history (see Q3).
- Pure-Python scoring package reading simple dataclasses (inputs: gaps list, counts, outstanding, ages) keeps SQL as "feature extraction" and Python as "policy", making golden/property tests cheap.
- Pitfall: BG/NBD-style P(alive) gives 1.0 for one-time buyers, and most small-shop customers are one-time or sparse; a heuristic based on "days since last purchase vs the customer's own median gap, with a shop-level fallback when the customer has fewer than ~3 gaps" is more honest for thin data. (Design recommendation, unsourced.)

#### Gaps
- No benchmark or engineering-blog source found for PostgreSQL aggregation latency at tens of thousands of rows per tenant; no PostgreSQL-specific FIFO payment allocation source (only SQL Server inventory analogue and my synthesis).
- No source found on materialized views in a multi-tenant (per-tenant refresh) setting.

### 2. Multi-tenant safety and testing (tenant isolation, property-based monotonicity, golden tests)

#### Takeaway
Isolation should be enforced twice (explicit merchant_id predicate in every query plus, ideally, PostgreSQL RLS with FORCE and a non-owner app role) and tested with at least two tenants against real PostgreSQL; Hypothesis suits scoring monotonicity and SQL-vs-Python differential tests, and golden tests pin segment boundaries.

#### Cited Findings
- RLS: with ENABLE and no policy, default-deny; table owners bypass RLS unless ALTER TABLE ... FORCE ROW LEVEL SECURITY; superusers and BYPASSRLS roles always bypass (FORCE does not override). USING governs reads/deletes, WITH CHECK governs inserts/updates. — [PostgreSQL 16: Row Security Policies](https://www.postgresql.org/docs/16/ddl-rowsecurity.html)
- Policies referencing only the current row's values are the simplest and best-performing; sub-SELECT policies add cost and can have race conditions under READ COMMITTED; unique/PK/FK checks bypass RLS (potential covert channel). — [PostgreSQL 16: Row Security Policies](https://www.postgresql.org/docs/16/ddl-rowsecurity.html)
- Common FastAPI pattern: set a session variable (e.g. app.current_tenant) per request from the verified JWT and read it in policies via current_setting; guidance (blogs, not official) says to test as the non-owner role the app uses, test write paths (insert with another tenant's id must fail), assert row_security_active, use at least two tenants, and run against real PostgreSQL not SQLite/mocks; check the setting cannot leak across pooled connections. — [Search result digest: fastapi-rls, qaskills, helpmetest, Atlas FAQ](https://www.atlasgo.io/faq/testing-rls) (blog-grade sources; PostgreSQL manual is authoritative)
- Hypothesis: @given with strategies (integers, lists, floats(allow_nan=False)); default 100 examples; useful property types include round-trip, "optimized matches slower correct implementation", and "financial transactions keep balances". — [Hypothesis tutorial](https://hypothesis.readthedocs.io/en/latest/tutorial/introduction.html)

#### Inferences
- Tenant isolation test matrix for each GET endpoint: seed merchants A and B with overlapping customer phone numbers and sale ids; assert (1) A's token never sees B's rows in list/detail/pagination cursors, (2) forging B's customer_id in path/query returns 404 (not 403, to avoid existence leakage), (3) aggregates (segment counts, totals) for A are unchanged after adding B data, (4) cursor/page tokens from A are rejected for B, (5) run as the production DB role. Parametrize over all insight endpoints automatically (iterate the FastAPI router) so a new endpoint without a test fails CI.
- v1 with SQLAlchemy: put merchant_id in a single repository/query-builder function so a missing filter is structurally hard; RLS is a defense-in-depth option but adds ops complexity (session variable on pooled connections: use SET LOCAL inside the transaction).
- Hypothesis properties for scoring (my design): monotonicity (more days overdue never lowers risk; more outstanding never lowers risk; longer silence relative to usual gap never lowers churn risk; more on-time payments never raises risk), bounds (score in [0,100], never NaN), determinism, permutation invariance of input order after sorting, and "Python scoring == SQL features pipeline" differential test on random generated ledgers. For monotonicity use st.composite to generate a base input and a "worsened" copy; assert score(worse) >= score(base). Use @example for known edge cases (zero purchases, single purchase, zero gap, future-dated rows, negative/refunded amounts). Set derandomize or a fixed profile in CI to avoid flaky failures but run a larger max_examples nightly.
- Golden tests: freeze a small hand-built CSV ledger per archetype (loyal regular, lapsed, new, chronic late payer, big-but-recent), expected segment, score, and reason codes in a versioned JSON; changes to thresholds require updating the golden file in the same PR, creating an audit trail. Include boundary tests exactly at thresholds (off-by-one days, timezone: store UTC but compute "days" in Asia/Kolkata).

#### Gaps
- No authoritative source for Hypothesis monotonicity/metamorphic patterns specifically (fetched page covered basics only); no source tested on SQLAlchemy 2 + pgbouncer SET LOCAL behavior.

### 3. Backtesting/evaluating a heuristic churn or risk score with little data; honest metrics

#### Takeaway
With little data, evaluate with time-based (not random) splits, report base rates and coarse calibration/lift per risk band with confidence intervals and counts, and say explicitly when n is too small; do not report AUC or accuracy alone.

#### Cited Findings
- scikit-learn reliability diagrams (CalibrationDisplay/calibration_curve) plot mean predicted probability vs observed positive fraction per bin; docs warn more bins require more data (default 5); quantile strategy gives equal-count bins; a "cube_root" bin rule (ceil(n^(1/3))) exists only in dev docs (1.10); empty bins are dropped. — [scikit-learn CalibrationDisplay](https://scikit-learn.org/stable/modules/generated/sklearn.calibration.CalibrationDisplay.html)
- BG/NBD treats churn as unobserved ("alive" latent state) in non-contractual settings, so there is no ground-truth churn label; P(alive) below 0.5 is used by some guides as a warning (tutorial-grade). — [PyMC-Marketing CLV quickstart](https://pymc-marketing.readthedocs.io/en/stable/notebooks/clv/clv_quickstart.html)

#### Inferences
- Define the label operationally and publish it: "churned = no purchase in the next H days where H = max(60, 2x the shop's median inter-purchase gap)"; for credit: "default = charge still unpaid >N days after due or never paid after 90 days". Because the label is a definition, say "likely lapsed" not "churned".
- Backtest procedure available even with no new tables: choose as-of dates T-90, T-60, T-30 from existing sales history; compute the score using only data before T (the SQL must accept an as_of parameter - build this in v1 even if the UI does not expose it); compare to outcomes in (T, T+H]. This is point-in-time reconstruction; it works only if sales are append-only (edits/deletes break it, so flag it).
- Report per merchant-pooled data: base rate, n per band, observed lapse/default rate per band (High/Medium/Low) with Wilson/Clopper-Pearson intervals, lift vs base rate, precision at top-k (what owners can act on, e.g. top 20 at-risk list), and monotonic ordering of bands. Report calibration only in 3-5 coarse bins; avoid AUC when positives are fewer than a few dozen. Include a trivial baseline (days since last purchase alone) and show the heuristic must beat it; many simple recency rules are hard to beat.
- Beware: survivorship/censoring (customers recently acquired lack a full horizon - exclude), seasonality (festivals: Diwali, weddings), label leakage (payment-reminder actions by the shop change outcomes), and selection bias for credit (only customers who were given credit have outcomes; you cannot evaluate those denied/not offered).
- Honest communication: version the scoring model, store model_version in API responses, state "based on N purchases in last X days"; below a minimum-data threshold return "not enough history" instead of a score. Frame as "heuristic ranking, not validated prediction" until calibrated on pooled data.

#### Gaps
- No source found on backtesting heuristic scores with very small n in small-retail settings; Brier score documentation was not retrieved. Statistical thresholds above are my recommendations.

### 4. UX for showing risk scores/segments to non-technical, possibly low-literacy users in India (bilingual, colour + text, reason codes, not a verdict)

#### Takeaway
Research on low-literate users supports graphics/icons plus voice and minimal text, with numbers acceptable and shallow navigation; pair colour with a word/icon, show 1-3 plain-language reasons instead of a numeric score, and frame outputs as suggestions with a next action. Evidence that explanations reduce over-reliance is mixed, so test, don't assume.

#### Cited Findings
- Microsoft Research India text-free UI work (700+ field hours, 570 participants in India, Philippines, South Africa) recommends graphical icons, minimal text, voice annotation, easy navigation, and use of numbers for people who are illiterate but not innumerate; text-only interfaces were unusable for first-time low-literacy users; consistent help features were often overlooked. — [MSR: UIs for low-literate users](https://www.microsoft.com/en-us/research/project/uis-low-literate-users/) and [Text-Free UI paper](https://courses.cs.washington.edu/courses/cse490d/09au/papers/Text-FreeUI.pdf)
- Low literacy correlates with difficulty with hierarchical navigation, so depth matters; a Chhattisgarh health-worker study found pre-recorded multilingual voice plus colour-coded graphical UI effective; VideoKheti found multimodal UI did not overcome all obstacles (voice+graphics are not sufficient on their own). — [MSR project summary via search](https://www.microsoft.com/en-us/research/project/uis-low-literate-users/)
- CGAP: changing how costs were presented lowered default rates from 29% to 20% in a Jumo lab experiment; requiring active opt-out raised viewing of loan terms from 9% to 23%; in Kenya/Tanzania very few borrowers had read terms; letting customers view/correct credit history at M-Kopa increased payments; repayment-reminder framing affects lateness. — [CGAP: Consumer Protection in Digital Credit](https://www.cgap.org/research/publication/consumer-protection-in-digital-credit)
- Explanations and automation bias: Vered et al. (2023) found explanations did not reduce, and sometimes increased, automation bias; Bussone et al. (2015) found fuller explanations raised trust and over-reliance; more verification effort may reduce complacency (2025 review). Evidence is mixed/small. — [Vered et al.](https://cris.biu.ac.il/en/publications/the-effects-of-explanations-on-automation-bias/), [Bussone et al. 2015](https://openaccess.city.ac.uk/id/eprint/13150/1/ICHI_2015_CameraReady.pdf), [Romeo & Conti 2025](https://link.springer.com/article/10.1007/s00146-025-02422-7)
- Regulatory analogue (US, not India): CFPB Circular 2023-03 says adverse-action reasons must be specific and accurately describe factors actually scored; vague labels fall short. Useful as a standard for reason-code quality, not as a legal requirement here. — [CFPB circular](https://files.consumerfinance.gov/f/documents/cfpb_adverse_action_notice_circular_2023-09.pdf)
- Khatabook serves 10M+ shop owners, many not comfortable with banking apps (Notion redesign case study, author lacked merchant access); OkCredit frames udhaar as "informal BNPL". No published usability study of ledger apps found. — [Khatabook redesign case](https://app.notion.com/p/Khatabook-App-Redesign-a1a010ff4f878248b10381340c5741d0), [OkCredit annual report 2021](https://okcredit.in/assets/OkCredit_Annual_Report_2021.pdf)

#### Inferences
- Show bands, not numbers: 3 states each with colour AND icon AND word in both scripts (e.g. green/tick "Theek / ठीक", amber/clock "Dhyan do / ध्यान दें", red/flag "Jaldi dekhein / जल्दी देखें"); never colour alone (colour-blindness, sun glare on cheap phones). Avoid "defaulter", "bad", "risk score 23"; use "payment late", "hasn't visited in 45 days (usually every 20)".
- Reason codes: at most 2-3 per customer, each a plain sentence with a number that the owner can verify against his own ledger ("₹1,200 pending for 40 days", "Last bought 38 days ago; usually every 15"), from a fixed enumerated set mapped to translations (reason code enum -> i18n key). Reasons must reflect actual scored inputs (CFPB standard of accuracy).
- Anti-verdict framing: a header like "Suggestion based on your records" plus the data window; always give an owner override ("I know this customer"/mark as trusted) and a path to the underlying transactions; no persistence of "bad customer" label; no sharing across merchants.
- Low-literacy aids: voice (tap speaker icon to hear the reason in Hindi, pre-recorded or browser TTS - Next.js can use Web Speech API but Hindi voice availability on low-end Android varies; test), numbers rendered in the user's preferred numerals, shallow navigation (segment card -> list -> customer: 2 taps), large touch targets, WhatsApp as the action channel. Pilot with 5-8 owners using think-aloud sessions; my recommendation, since no India-specific merchant study was found.
- Bilingual: ship Hindi first-class (translated by a native speaker, not machine), keep terms the owners already say (udhaar, baaki, bahi khata), allow a language toggle that persists, handle Devanagari font rendering/line-height; use ICU plural forms.
- One-click retention draft: open a pre-filled message draft for owner review (not auto-send), listing only customers with marketing consent=true; show "12 of 30 customers can be messaged; 18 haven't agreed" so the exclusion is visible. Draft text in the owner's language, with an opt-out line.

#### Gaps
- No Google/PhonePe/Paytm for Business design write-ups on risk or segment presentation were found; no research on Hindi-specific risk wording. Recommendations on wording are untested.

### 5. Pitfalls of credit warnings at point of sale (alert fatigue, bias, reliance); consent for marketing drafts

#### Takeaway
Alert fatigue is well documented in clinical decision support (override rates around half to over 70%), so use the warning sparingly, make it informational and non-blocking, and tune by outcome data; bias and over-reliance risks are real and require guardrails.

#### Cited Findings
- Outpatient e-prescribing study: 52.6% of 157,483 alerts overridden, about 53% of overrides appropriate, varying 12% to 92% by alert type; inpatient study: 73.3% overridden, with appropriateness again varying widely by type; a 2020 systematic review recommends optimizing alert types and explaining rationale. — [PubMed 24166725](https://www.pubmed.ncbi.nlm.nih.gov/24166725/), [JMIR Med Inform 2020](https://medinform.jmir.org/2020/7/e15653/PDF), [PubMed 29092059](https://pubmed.ncbi.nlm.nih.gov/29092059) (a 90% average override figure circulated via a blog was not verified)
- Automation-bias literature: explanations can raise trust and over-reliance; verification effort may reduce complacency. — [Bussone 2015](https://openaccess.city.ac.uk/id/eprint/13150/1/ICHI_2015_CameraReady.pdf), [Romeo & Conti 2025](https://link.springer.com/article/10.1007/s00146-025-02422-7)
- CGAP: transparency and the ability to see/correct one's own credit data improved repayment, supporting a "show your inputs, allow correction" design. — [CGAP](https://www.cgap.org/research/publication/consumer-protection-in-digital-credit)
- DPDP Act 2023 (India): consent must be specific to the notice purpose, a new purpose needs fresh consent, withdrawal must be about as easy as giving consent (s.6(4)) and does not retroactively invalidate prior processing, notice must precede consent and be available in English or an 8th-Schedule language (one source; the 2025 Rules were not checked directly). — [AZB: consent and legitimate uses](https://www.azbpartners.com/bank/india-digital-personal-data-protection-act-2023-part-two-consent-and-legitimate-uses/), [Chambers](https://chambers.com/articles/s-r-data-yes-means-yes-managing-consent-under-india-s-new-data-protection-law), [Law and Other Things](https://lawandotherthings.com/explainer-the-consent-regime-under-dpdpa-2023/)

#### Inferences
- Fire the POS warning only when a rule with demonstrated signal triggers (e.g. new sale on credit AND existing outstanding above X AND oldest unpaid charge older than Y days), show it at most once per customer per session/day, one line with the reason and a one-tap "Continue" that is the default focus; never block. Track warning shown / continue / reduce amount / cancel rates to detect fatigue (target: do not warn on more than a small share of credit sales; if >~30% of credit sales trigger, thresholds are too loose - heuristic, unsourced).
- Bias risks: proxies (neighbourhood, name, caste/religion inferred from name, gender) must not enter features; use only the shop's own ledger behaviour (amounts, ages, repayments); thin-file customers (new, few transactions) should show "not enough history", not "high risk"; document that scores are relative to one shop's data. Audit disparate warning rates by any attributes you hold (e.g. gender if captured) with care for privacy.
- Reliance/harm risks: shopkeepers may refuse credit to long-standing customers because of a flag, or use warnings to embarrass/pressure customers; keep it private to the owner, no customer-facing display, avoid wording that reads as a judgment of character, let owners dismiss/trust a customer and respect it. Log that the warning is advisory.
- Credit is distinct from marketing: marketing drafts must filter on a stored, purpose-specific marketing_consent (with timestamp, source, and withdrawal state); do not infer consent from purchase history or from ledger/transactional use of the number. Check the in-force DPDP Rules and WhatsApp business policy opt-in requirements with counsel before launch.

#### Gaps
- No studies of credit-warning UX specifically at kirana point of sale; the alert-fatigue evidence is from healthcare and is transferred by analogy. DPDP Rules 2025 text on promotional use not verified; legal review is needed.


<!-- Original source: india-legal.md -->
## India legal and regulatory constraints: merchant software that profiles customers, shows an advisory "credit-risk score" and marketing segments

Research notes, as of 19 Nov 2026. Research only, not legal advice. Many sources are law-firm or vendor blogs; primary texts (Gazette, RBI, TRAI) were mostly not directly readable in this session.

### 1. DPDP Act 2023 and DPDP Rules 2025: status, roles, duties, profiling, penalties

#### Takeaway
The DPDP Rules were notified 13/14 Nov 2025 with phased commencement. Core duties (notice, consent, rights, retention, security) bite from about 13/14 May 2027, unless MeitY's proposed cut to 12 months was adopted (no confirmation found). The merchant is almost certainly the Data Fiduciary and the vendor a Data Processor, but the vendor becomes a (joint) fiduciary if it decides purposes itself (e.g. cross-merchant scoring). The Act has no specific "profiling consent" rule, but general notice/consent/purpose limits apply to scoring and segmentation, and children's behavioural monitoring is barred.

#### Cited Findings
- Phasing: immediate effect (13 Nov 2025) for definitions, Data Protection Board set-up, rule-making (Rules 1, 2, 17-21); 12 Nov 2026 for consent-manager registration (Rule 4); 12 May 2027 for all remaining substantive provisions (notice, consent, legitimate uses, fiduciary obligations, children, data-principal rights, cross-border; Rules 3, 5-16, 22, 23). — [AZB & Partners](https://www.azbpartners.com/bank/indias-digital-personal-data-protection-act-phased-rollout-and-key-compliance-milestones/)
- Exact dates vary by a day between sources (13 vs 14 Nov 2025; 12/13/14 May 2027). — [Legal500 (Saga Legal)](https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/the-privacy-timer-starts-now-analysing-the-dpdp-rules-and-its-18-month-countdown); [India Briefing](https://www.india-briefing.com/news/india-dpdp-compliance-timeline-enforcement-2026-27-44740.html/)
- Compression proposal: on 23 Jan 2026 MeitY consulted on cutting the general window from 18 to 12 months (to 13 Nov 2026), enforcing Rule 8(3) retention within 90 days, Rules 13(4)/15 (SDF cross-border) and s.17(2) state exemptions immediately; comments due 4 Feb 2026. An April 2026 article reports only proposals, no final decision. — [Legal500/Mondaq](https://www.legal500.com/intelligence/india/privacy/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs)
- India Briefing (2026) still shows an 18-month window ending 13-14 May 2027 and calls dates indicative. — [India Briefing](https://www.india-briefing.com/news/india-dpdp-compliance-timeline-enforcement-2026-27-44740.html/)
- Processor liability: the fiduciary must ensure compliance for processing done by a processor on its behalf irrespective of contrary agreement (s.8(1)); erasure duty extends to processors (s.8(7)). — [Taxmann](https://www.taxmann.com/post/blog/exemptions-under-dpdp-act) (as summarised in search results)
- Notice (Rule 3): must be distinguishable from T&Cs, understandable standalone, state personal data processed, purposes, and goods/services/uses enabled; give a link to withdraw consent and exercise rights; withdrawal as easy as giving consent. — [Legal500 Rules highlights](https://www.legal500.com/intelligence/india/privacy/digital-personal-data-protection-rules-2025-highlights)
- Security (Rule 6): encryption/masking/tokens, access controls, monitoring and logging, continuity; breach-detection logs kept at least 1 year; measures indicative. — same source
- Breach: initial intimation to Board without delay, detailed report within 72 hours; notice to affected principals without delay. — same source
- Retention (Rule 8(3)): personal data, traffic data and logs retained at least 1 year for specified purposes; 3-year inactive-user cap applies only to e-commerce/social/gaming above user thresholds (20M/5M) with 48-hour pre-erasure notice. A merchant ledger tool is not in that class. — same source
- Rights/grievance (Rule 14): publish how to exercise rights; nominee right; grievance resolution within 90 days at most. — same source
- Children: verifiable parental consent for under-18s; s.9 bars tracking, behavioural monitoring and targeted advertising aimed at children; narrow exemptions (healthcare, education, creche, safety). — [Legal500 Rules highlights](https://www.legal500.com/intelligence/india/privacy/digital-personal-data-protection-rules-2025-highlights); [ELP](https://elplaw.in/leadership/processing-of-childrens-personal-data-under-the-dpdp-act-what-does-it-means-for-businesses-3/)
- Significant Data Fiduciaries (Rule 13): annual DPIA and independent audit, and due diligence that algorithmic software is verified not to harm principals' rights; SDF status is by government notification. — Legal500 Rules highlights
- Penalties (secondary summaries): Rs 250 crore for security-safeguard failure, Rs 200 crore for breach-notification failure and children's obligations, Rs 50 crore for other violations; a "Rs 500 crore cumulative" figure is unverified. — [Tsaaro](https://tsaaro.com/blogs/regulatory-carve-outs-examining-exemptions-under-the-dpdp-act-2023-and-dpdp-rules-2025) (search summary; amounts not read from the Schedule)
- DPDP removed s.43A IT Act, so breach liability moves to DPDP penalties. — same search summary

#### Inferences
- Roles: merchant decides why/how (credit-on-account decisions, retention campaigns), so is the fiduciary; vendor is a processor only if it processes solely on merchant instructions under contract. Using merchants' customer data to train shared models or build cross-merchant scores for the vendor's own ends would make the vendor a fiduciary (or joint) needing its own notice and legal basis.
- No profiling-specific consent in the Act as I recall it (background knowledge, not re-verified): consent must be free, specific, informed, unambiguous, limited to stated purposes (s.6). Scoring and segmentation are purposes that must be named in the notice. Legitimate uses (s.7) do not cleanly cover marketing, so marketing and scoring likely need consent. Recording a credit sale is arguably part of the customer relationship; an inferred risk score used for other purposes is less clearly covered.
- Accuracy: s.8(3) (background knowledge, verify) requires completeness/accuracy where data is used to decide about the principal or disclosed to another fiduciary; relevant to scores influencing credit refusal.
- Personal/domestic-purpose exemption does not cover businesses.
- Small merchants will struggle with consent capture; vendor should ship notice/consent tooling since the product shapes compliance.

#### Gaps
- Primary DPDP Act/Rules text not read (meity.gov.in, indiacode); section numbers beyond those in sources are from background knowledge.
- Whether MeitY notified the 12-month compression or Rule 8(3) change: no confirmation. Check Gazette.
- Whether small merchants/start-ups get any s.17(3) relaxation: none confirmed.
- Penalty Schedule not read directly.

### 2. Credit Information Companies Act 2005, RBI digital lending rules, "credit bureau" licensing

#### Takeaway
An advisory score derived from a shop's own ledger and shown only to that shop does not on its face fall under the CIC Act or RBI digital-lending rules, which target credit institutions, CICs and their specified users. The line is crossed by pooling or sharing scores or repayment data across merchants or with lenders, or by acting as a lending-service channel. Evidence is thin; legal opinion needed on the "credit information business" boundary.

#### Cited Findings
- CIC Act s.2(d): "credit information" means information relating to listed matters including creditworthiness of any borrower of a credit institution (2(d)(iv)); "credit institution" means a banking company and includes NBFCs (s.2(f)); "specified user" is a credit institution or CIC member or others RBI specifies (s.2(l)). — [Act s.2](https://www.advocatekhoj.com/library/bareacts/creditinformation/2.php)
- s.3 prohibits carrying on credit information business without CIC registration; membership limited to credit institutions, CICs and specified users (commentary only; Act PDF not read). — [IFSCA copy of Act](https://www.ifsca.gov.in/Document/Legal/71-the-credit-information-companies-regulation-act-2005-12092020034712.pdf)
- RBI (Digital Lending) Directions, 2025 (8 May 2025) replaced 2022 guidelines: regulated entities must report digital loans (including short-term/deferred payment) to CICs, report DLAs on CIMS, collect data need-based with explicit borrower consent, and remain responsible for LSP data practices. — [RBI](https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12848); [Mondaq overview](https://www.mondaq.com/india/financial-services/1629916/rbi-digital-lending-directions-2025-an-overview)
- RBI FREE-AI report (13 Aug 2025): 7 sutras, 26 recommendations incl. fairness/equity and explainability; advisory. — [KPMG](https://kpmg.com/in/en/insights/2025/09/rbis-free-ai-committee-report-in-the-financial-sector.html); [Bar & Bench](https://www.barandbench.com/view-point/rbis-free-ai-framework-navigating-the-legal-and-regulatory-landscape)

#### Inferences
- A merchant's internal view of its own customers' ledger behaviour is not "credit information" about borrowers of a credit institution and the merchant is not a credit institution, so no CIC registration appears needed (my reading, unsourced).
- Triggers: (a) selling/exchanging scores or ledger data across merchants (arguable informal bureau); (b) passing scores to banks/NBFCs or acting as an LSP/DLA, which brings RBI Directions via the regulated entity plus DPDP consent for sharing; (c) auto-deciding credit as a lender's agent; (d) naming it a "credit score". Safer label: "payment-behaviour indicator".
- Merchant giving its own udhaar is informal trade credit, not RBI-regulated lending, unless it becomes a lending business (state money-lender laws: uncertain).

#### Gaps
- Full CIC Act s.3, s.17, penalties and CIC Regulations 2006 not read; RBI Directions text only seen as index; 1 Nov 2025 multi-lender provision status unverified.
- No source on whether ledger-derived informal scores have been treated as credit information.
- State money-lending laws not researched.

### 3. Marketing messages: TRAI/DLT, WhatsApp, email

#### Takeaway
Promotional SMS needs DLT-registered entity, header, content template and consent, with DND scrubbing; WhatsApp needs opt-in and approved templates for outbound marketing; DPDP adds purpose-specific consent from 2027. Mostly vendor-sourced; verify against TRAI primary text.

#### Cited Findings
- TCCCPR 2018 (notified 19 Jul 2018, in force 28 Feb 2019) is the core framework; senders register on DLT with headers, content templates and consent templates. — [Message Central](https://www.messagecentral.com/en-in/sms-guideline/india) (vendor, unverified)
- Feb 2025 TRAI amendments and 2025 header-suffix (-P/-S/-T/-G) scheme reported by vendor, not confirmed against gazette. — same
- Promotional SMS: DLT template plus DND scrubbing, daytime hours; CTA/URL whitelisting from 1 Oct 2024 (vendor claim). — same
- WhatsApp: per-message pricing since 1 Jul 2025; only template messages can be sent outside the customer service window; India marketing rate about Rs 0.8631 from 1 Jan 2026 (BSPs cite up to Rs 1.09; sources conflict). — [Meta docs](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md); [Baat.ai](https://baat.ai/blog/whatsapp-api-pricing-india)

#### Inferences
- Retention campaigns need per-channel customer opt-in records, DLT template approval, opt-out handling, send-time windows, and a merchant-controller/vendor-processor contract. Do not send from a shared header without consent evidence and scrubbing.
- Email: no Indian anti-spam statute found (background knowledge, unsourced); DPDP consent and provider policies govern in practice.

#### Gaps
- WhatsApp opt-in policy text not retrieved; TRAI primary regulations not read; no authoritative source on email norms.

### 4. Automated decision-making, fairness, disclaimers, human in the loop

#### Takeaway
No general ADM or algorithmic-discrimination statute for private scoring found; DPDP has no GDPR Art. 22-style right. Constraints are indirect: consent/purpose limits, accuracy duty, SDF algorithmic due diligence, advisory RBI FREE-AI norms. Guardrails should be voluntary best practice.

#### Cited Findings
- SDFs must verify algorithmic software does not risk principals' rights, plus annual DPIA/audit. — [Legal500 Rules highlights](https://www.legal500.com/intelligence/india/privacy/digital-personal-data-protection-rules-2025-highlights)
- RBI FREE-AI has fairness, accountability and explainability pillars; advisory. — [KPMG](https://kpmg.com/in/en/insights/2025/09/rbis-free-ai-committee-report-in-the-financial-sector.html)
- Fiduciary accountable for processor compliance. — [Taxmann](https://www.taxmann.com/post/blog/exemptions-under-dpdp-act)

#### Inferences
- Label score "advisory, based only on your own records, not a bureau score"; show top factors and data date; never auto-block a sale or credit; require merchant action; give customers a dispute/correction path; exclude protected attributes and proxies (religion, caste, gender, locality, surname); periodic bias/drift review; log score version and inputs.

#### Gaps
- Consumer Protection Act 2019 and CCPA dark-pattern guidelines not researched; no Indian case law on algorithmic scoring found.

### 5. Practical compliance checklist for the product

#### Takeaway
Treat merchant as fiduciary, vendor as processor; build consent/notice/rights tooling in; keep scoring advisory and per-merchant; avoid cross-merchant pooling or lender sharing without legal sign-off.

#### Cited Findings
- Driving rules (notice with withdrawal link, 90-day grievance, 1-year logs, 72-hour breach report, parental consent under 18): see section 1 — [Legal500](https://www.legal500.com/intelligence/india/privacy/digital-personal-data-protection-rules-2025-highlights)

#### Inferences (own recommendations)
- Display: customer-facing notice/consent script or QR naming purposes (ledger, reminders, segments, score); advisory disclaimer and factor explanation; per-channel opt-out status.
- Log: consent (who, when, text version, channel), withdrawals, message sends with DLT template id, score version/inputs/changes, admin/access actions; security logs at least 1 year.
- Store: minimal fields; separate identifiers from derived scores; encryption; per-merchant tenancy isolation, no cross-merchant joins; defined retention (delete or anonymise after purpose ends, subject to tax/legal retention).
- Customer rights: access summary (data, score, segments), correction, erasure and consent withdrawal via merchant with vendor tooling; nominee; grievance contact; 90-day SLA; propagate erasure to processors/backups.
- Children: detect minors where feasible; exclude from scoring, segmentation and marketing.
- Contracts: DPA with merchants (instructions-only, sub-processors, breach notice, deletion on exit); breach playbook with 72-hour Board report.
- Marketing: DLT registration, consent templates, DND scrub, WhatsApp opt-in and template approval.
- Do not: share scores with lenders/third parties, call it a credit score, or auto-decide credit without counsel review.

#### Gaps
- Lawyer review needed on role characterisation, cross-merchant features, lender integrations.


<!-- Original source: rfm-churn-methods.md -->
## RFM segmentation and churn-risk estimation for very small retail merchants with sparse data

### 1. Established RFM scoring/segmentation approaches (quintile vs rule-based) and which work with tens to hundreds of customers

#### Takeaway
Quintile (1-5) RFM is the standard but practitioners explicitly say it is unstable below a few hundred active customers; coarser scales (3x3x3), few segments (5-6), or fixed rule-based mappings are the recommended small-data fallback. This supports the proposed rule-based, merchant-relative design with 6 segments. Note: most sources are vendor blogs, so numbers are rules of thumb.

#### Cited Findings
- Quintile scoring (top 20% = 5, bottom 20% = 1) is the standard approach; full 5x5x5 gives 125 combinations, called unmanageable; aim for 8-12 groups with clear actions — [HelloAgain](https://www.helloagain.com/en/blog/rfm-customer-segmentation)
- Reliable RFM needs roughly 300-500 active contacts; with fewer, quintiles get too small and single outliers have outsized effect. For smaller databases use a 3x3x3 variant and only 5-6 main segments; under 3 months of history is unreliable — [HelloAgain](https://www.helloagain.com/en/blog/rfm-customer-segmentation)
- With small samples, segment assignments should be treated as tentative/provisional, and an RF-only model (no monetary) is a workable shortcut — [HelloAgain](https://www.helloagain.com/en/blog/rfm-customer-segmentation)
- Another vendor recommends a 1-3 scale instead of 1-5 below ~200,000 customers because quintile boundaries are unstable (a much more conservative threshold, shows rules of thumb vary wildly) — [LatentView](https://www.latentview.com/blog/rfm-analysis/)
- Quintile scoring keeps thresholds relative to the merchant's own base — [MetricGate](https://metricgate.com/blogs/rfm-segmentation-for-marketing/)
- An academic study favors rule-based mapping of scores to named segments for transparency (avoids tuning/post-hoc interpretation of clustering), though it still uses quartiles for scoring — [Univ. of Tehran paper](https://aie.ut.ac.ir/article_103084_1f9707900df354567fe212ebf5f2dd1c.pdf)
- Typical 11-segment taxonomy (Champions, Loyal, Potentially Loyal, New, Promising, Need Attention, Before Emigration/At Risk, High-Risk, Sleeping, Lost); segments described as hypotheses; customers move between them monthly; update monthly at minimum, weekly for short purchase cycles — [HelloAgain](https://www.helloagain.com/en/blog/rfm-customer-segmentation)
- Fader, Hardie & Lee (JMR 2005) link RFM to CLV via Pareto/NBD + gamma-gamma, showing RFM summary statistics are sufficient inputs and introducing iso-value curves showing that different R/F combinations can have similar future value (i.e., naive additive RFM scores can mis-rank) — [Fader/Hardie abstract](https://brucehardie.com/abstracts/abstract-fhl_rfm_clv_2005-02.html)

#### Inferences
- A merchant-median-relative rule set (e.g. F >= 2x median, recency <= median gap) is a defensible small-data analogue of a 3-level score and avoids unstable percentile cuts. Keep segment count at 6 (within the 5-6 guidance).
- Median-relative thresholds are robust to outliers; consider a floor (absolute minimum days/visits) so a merchant whose median is 1 does not produce degenerate thresholds, and a minimum customer count (e.g. ~20-30, my suggestion, not sourced) below which segments display as "provisional".
- Monetary dimension can be dropped or made secondary at small N (RF-only is accepted practice), reducing noise.
- Because the Fader et al. iso-value insight shows R and F trade off, rule-based segments should be ordered so high F with long recency is not labelled CHAMPION (aligns with AT_RISK rule).

#### Gaps
- No peer-reviewed source giving a minimum customer count for RFM; the 300-500 figure is vendor opinion.
- No sources on RFM specifically in kirana/Indian micro-retail.

### 2. Non-contractual churn models (Pareto/NBD, BG/NBD, gap-ratio heuristics): are 1.5x / 2.5x median-gap thresholds reasonable; defensible minimum purchase counts

#### Takeaway
Probabilistic buy-till-you-die models need summary stats (frequency, recency, T) and degrade with sparse repeat data; evidence suggests simple heuristics often match them at the individual level (Wubben & von Wangenheim 2008). Per-customer inter-purchase-time control-chart approaches (Holtrop & Wieringa) are the closest academic analogue to a gap-ratio rule. I found no source validating the specific 1.5x/2.5x multipliers or the >=3 purchase minimum; these should be treated as tunable heuristics.

#### Cited Findings
- BG/NBD (Fader, Hardie, Lee, Marketing Science 2005): alternative to Pareto/NBD, dropout can occur only right after a purchase; yields very similar results to Pareto/NBD and parameters can be fit in Excel — [Fader/Hardie/Lee](https://repository.upenn.edu/marketing_papers/282/)
- BG/NBD assumptions: exponential inter-purchase time while active with gamma-distributed rate across customers; dropout probability p after each transaction, beta-distributed — [PyMC-Marketing](https://www.pymc-marketing.io/en/stable/notebooks/clv/bg_nbd.html)
- Inputs are per-customer frequency (repeat purchases), recency (age at last purchase), T (age at end of observation); single-purchase customer has recency 0 and frequency 0 — [PyMC-Marketing](https://www.pymc-marketing.io/en/stable/notebooks/clv/bg_nbd.html)
- BG/NBD limitations: no numeric minimum given, but "very sparse data or almost no repeat purchasing leads to unreliable fits"; dropout only after purchases; ignores seasonality/covariates; assumes stationarity; poor choice when many customers do not repeat — [MetricGate BG/NBD docs](https://metricgate.com/docs/bg-nbd-buy-till-you-die-model/)
- Alive probability caveat: projections assume no future purchases so it declines over time; frequent buyers' alive probability can fall quickly, interpret with care; estimates use population-level parameters, not purely individual — [PyMC-Marketing](https://www.pymc-marketing.io/en/stable/notebooks/clv/bg_nbd.html)
- BG/NBD logic mirrors the gap-ratio idea: two customers with 8 purchases each, the one last seen 40 weeks ago is inferred as likely dropped out — [MetricGate](https://metricgate.com/docs/bg-nbd-buy-till-you-die-model/)
- Wubben & von Wangenheim (J. Marketing 2008, 72(3), 82-93): simple managerial heuristics perform at least as well as stochastic models on managerially relevant tasks, except aggregate future-purchase predictions; authors caution about implementing stochastic models — [summary via search of MSI/other citations](https://thearf-org-unified-admin.s3.amazonaws.com/MSI/2020/10/MSI_Report_20-120.pdf) (the exact paper text not fetched; see Gaps)
- Same line: the "9 months without purchase = inactive" hiatus rule (airline, apparel retailer) often classified as accurately as Pareto/NBD, but a single fixed hiatus misclassifies high- or low-frequency customers — [MSI Report 20-120 as summarized in search results](https://thearf-org-unified-admin.s3.amazonaws.com/MSI/2020/10/MSI_Report_20-120.pdf)
- Holtrop & Wieringa (MSI Working Paper 20-120, 2020): gamma-gamma control chart models each customer's mean inter-purchase time and its variation to set inactivity boundaries; predicted activity better than competing models; field test in greetings/gifts raised activity by 1.9-3.5 pp — [Maastricht CRIS](https://cris.maastrichtuniversity.nl/en/publications/timing-customer-reactivation-initiatives)
- Pareto/NBD lets customers die at any time; BG/NBD is recommended instead when MLE difficulty matters — [MetricGate](https://metricgate.com/docs/bg-nbd-buy-till-you-die-model/)

#### Inferences
- Comparing recency to the customer's own typical gap is conceptually the same thing BG/NBD and the control-chart do (silence long relative to personal rhythm = lower alive probability), and it fixes the frequency-misclassification flaw of a global hiatus rule. This validates the design direction.
- Ratios 1.5x and 2.5x are plausible: under an exponential gap model with mean m, P(gap > 1.5m) is about 22% and P(gap > 2.5m) about 8% (simple math: e^-1.5, e^-2.5); so ratio >2.5 on mean gap is about a 1-in-12 event if still active. Using the median instead of mean shifts this: for exponential, median = 0.69*mean, so ratio 1.5x median = 1.04x mean (P about 35%) and 2.5x median = 1.73x mean (P about 18%). Thus median-based thresholds are considerably more aggressive than they look; 2.5x median is only about 18% likely under pure exponential randomness, producing false positives. Consider using ~3x and ~4.5x median (or ratios on mean) for exponential-like irregular buyers, or base thresholds on a robust spread (median + k*MAD/IQR), mirroring the control-chart approach. This is my derivation, not a sourced claim.
- With only 3 purchases there are only 2 gaps; a median of 2 gaps is very noisy. Suggest >=4 purchases (3 gaps) for HIGH risk, or shrink the personal median toward the merchant median (empirical-Bayes style: blend weights n/(n+k)); also floor the gap at merchant-wide median/some minimum so a customer with two same-week purchases is not flagged after a few days.
- Customers with <3 purchases should fall back to merchant-level rule (days since last visit vs merchant median gap), labelled differently (e.g. ONE_TIME/NEW).

#### Gaps
- No source validating 1.5x/2.5x multipliers; no source for minimum purchases = 3. No published minimum-purchase requirement for BG/NBD found.
- Full text of Wubben & von Wangenheim not read; details of heuristics (hiatus length) come from secondary summaries.
- Holtrop & Wieringa multiplier/boundary specifics (e.g. number of SDs) not extracted (PDF unreadable via fetch).

### 3. Pitfalls: seasonality, irregular purchasers, new customers, voided/refunded sales, small-sample noise

#### Takeaway
Known issues: BG/NBD ignores seasonality and assumes stationarity; fixed rules misclassify low/high-frequency customers; cancelled/refunded orders should generally be excluded before scoring; small samples make quantile cuts and per-customer medians noisy. Little sourced guidance exists on seasonality for micro-retail.

#### Cited Findings
- Seasonality/covariates are ignored unless the model is extended; behaviour assumed stationary — [MetricGate](https://metricgate.com/docs/bg-nbd-buy-till-you-die-model/)
- Data cleaning: exclude cancelled orders, failed payments, test transactions, duplicates and fully refunded purchases; partial refunds can reduce order value or be negative rows; keep status fields and reconcile totals before scoring — [Towards AI write-up](https://pub.towardsai.net/customer-segmentation-and-retention-strategy-using-transactional-data-9b74e0d27e35); [Dotdigital](https://support.dotdigital.com/en/articles/8199265)
- Online Retail II RFM projects drop cancellations (invoices starting "C") and zero-price rows — [Regan Thistle portfolio](https://rthistle-data.github.io/regan-portfolio/rfm-segmentation.html)
- Small quintiles: single outlier customers have outsized effect — [HelloAgain](https://www.helloagain.com/en/blog/rfm-customer-segmentation)
- Fixed-hiatus business rule depends on purchase frequency; high- or low-frequency customers are misclassified — [MSI Report 20-120 summary](https://thearf-org-unified-admin.s3.amazonaws.com/MSI/2020/10/MSI_Report_20-120.pdf)
- Kirana context: retention is driven by credit (khata), personal relationship and home delivery; quick-commerce is pressuring store customer counts (vendor/press sources, low reliability) — [ISB](https://execed.isb.edu/en/ep/research-perspectives/article/the-dual-channel-strategy--cpg-firms-and-the-importance-of-kiran.html); [Flourish Ventures](https://flourishventures.com/research/digitizing-the-corner-shop/india-spotlight/)

#### Inferences
- Void/refund handling: drop voided sales entirely; for full refunds remove the sale (so it does not count as a purchase or reset recency); for partial refunds keep the visit but net the monetary value. A refund-only visit must not reset "last purchase".
- Seasonality (festival periods such as Diwali, weddings, school terms, monsoon): suggest a "paused/seasonal" damper, e.g. do not raise risk when the customer's own prior-year gap pattern includes long gaps, or when the merchant-wide traffic is down; at minimum cap alert at MEDIUM during a merchant-wide slowdown (if merchant's active-customer count falls a lot vs its own baseline). Unsourced design suggestion.
- Irregular purchasers (e.g. monthly stock-up buyers vs daily milk buyers) are why a per-customer gap beats a global threshold. Very high gap variance (CV > ~1) should lower confidence.
- Kirana customers often shop at multiple stores and pay cash without identification, so "lapsed" may only mean shifted share of wallet; the data only identifies customers captured at billing (phone number) - label as "not seen recently" rather than "lost".

#### Gaps
- No credible source found on seasonality handling for small offline merchants; none quantifying khata/credit purchasers' purchase regularity.
- No Indian-specific RFM/churn research found; kirana sources are mostly vendor/press.

### 4. Presenting explainable reason codes to non-technical shopkeepers

#### Takeaway
Practitioner consensus: ship a score only with a reason and next action; keep a small reason library (5-7); use short business-language labels describing observed behavior, not model internals. A deterministic rule design makes reason codes exact rather than approximated.

#### Cited Findings
- Per-customer reason fields (reason_1, reason_2) mapped to a playbook; "ship a score only when you can ship a reason and a next best action" — [Fitgap](https://us.fitgap.com/stack-guides/modeling-repeat-purchase-and-churn-with-explainability-stakeholders-trust)
- Start with 5-7 reason codes drawn from data and user interviews — [Stripo field guide](https://research.stripo.email/churn-prediction-retention-general-field-guide)
- Business-first language, short labels, show only drivers that matter, different audiences need different detail — [Yellowfin](https://www.yellowfinbi.com/blog/explainable-ai-in-customer-facing-analytics-how-yellowfin-turns-predictions-into-action)
- Replace raw score with plain statement of what changed, when, and likely impact; each flagged account should have an owner and suggested action; match the action to the reason — [Userpilot](https://userpilot.com/blog/reduce-churn/); [Stripo](https://research.stripo.email/churn-prediction-retention-general-field-guide)
- Monitor for explanation drift if automation is used (SHAP-based) — [Fitgap](https://us.fitgap.com/stack-guides/modeling-repeat-purchase-and-churn-with-explainability-stakeholders-trust)

#### Inferences
- Suggested wording from the heuristic: "Usually buys every ~7 days; hasn't visited for 19 days (about 2.7x usual)". Show the customer's own numbers (usual gap, days away, count of purchases) rather than "ratio" or "median".
- Use labels/colors as ordinal (Normal / Watch / Likely to be lost) and avoid false precision (no percentages); include confidence note when purchases < 5 ("only 3 visits so far, rough estimate").
- Pair each segment with one simple action (WhatsApp thank-you, small offer, call, remind about credit/khata balance), localized (Hindi/regional), possibly icons/voice for low literacy (unsourced).
- Provide a one-tap "why?" drill-down and let merchants override/snooze (feedback also yields calibration data).

#### Gaps
- No academic/HCI evidence specific to shopkeepers with low digital literacy; sources are generic SaaS vendors (low-to-moderate reliability).

### 5. Lightweight open-source implementations worth referencing

#### Takeaway
`lifetimes` (Python) is the classic BG/NBD/Pareto/NBD library but is no longer maintained; PyMC-Marketing is the maintained Bayesian successor. For a deterministic app, these are best used offline as validation benchmarks (compare heuristic flags with BG/NBD P(alive)) rather than in production.

#### Cited Findings
- `lifetimes` depends only on Numpy, Scipy, Pandas; provides utilities to convert transaction logs into frequency/recency/T summaries — [PyPI Lifetimes](https://pypi.org/project/Lifetimes/0.1.6.3/); [GitHub README](https://github.com/CamDavidsonPilon/lifetimes/blob/821e0103ed1f38d28031f50586117e7f656dfcdd/README.md)
- PyMC-Marketing notes lifetimes is no longer maintained and offers a Bayesian BG/NBD with alive-probability outputs; Bayesian fits (priors) can help with sparse data, though MAP vs MCMC gave different dropout parameters — [PyMC-Marketing BG/NBD](https://pymc-marketing.readthedocs.io/en/stable/notebooks/clv/bg_nbd.html); [notebook](https://www.pymc-marketing.io/en/stable/notebooks/clv/bg_nbd.html)
- BG/NBD parameters can be fit even in Excel (original paper) — [Fader/Hardie/Lee](https://repository.upenn.edu/marketing_papers/282/)
- Bruce Hardie's site hosts the original paper PDF and Excel spreadsheets — [brucehardie.com](https://www.brucehardie.com/papers/bgnbd_2004-04-20.pdf)
- I did not verify `btyd` (the user-named library) — no source found in this session.

#### Inferences
- Validation plan: for pilot merchants with enough data (e.g. >= 100 repeat customers), fit BG/NBD offline and check whether the gap-ratio HIGH flag corresponds to low P(alive); tune multipliers on holdout (customer who did not return within the following window).
- Per-merchant BG/NBD fitting for tens of customers is not advisable (unreliable fits); hierarchical/pooled priors across merchants would be needed.

#### Gaps
- `btyd` not evaluated; maintenance status of forks of lifetimes not checked.
- No benchmark of these libraries on micro-merchant-sized datasets found.

### Summary of recommendations for the proposed design (derived from the above)
1. Keep the deterministic, merchant-relative rule-based segments (6 segments is within the 5-6 small-data guidance); show a "provisional" flag at small N.
2. Churn heuristic direction is validated (personal-gap comparison matches the control-chart and BG/NBD logic and avoids fixed-hiatus misclassification). The exact 1.5x/2.5x multipliers and >=3 purchases are unvalidated; under an exponential model they are aggressive when applied to the median (my calculation). Consider mean-based or higher multipliers, >=4 purchases for HIGH, shrinkage of personal gap toward merchant median, and a minimum absolute-days floor.
3. Exclude voided/fully-refunded sales; refunds must not reset recency.
4. Add seasonality/merchant-wide slowdown damping and a low-confidence note for irregular buyers.
5. Present reason codes as concrete personal numbers plus one suggested action; 5-7 codes max.
6. Calibrate with a holdout test and, optionally, BG/NBD (PyMC-Marketing) as an offline benchmark.
