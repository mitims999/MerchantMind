# Analytics methodology and evidence

The local MVP uses deterministic calculations and explainable baselines. No trained model,
causal growth effect or official payment verification is implied.

## Records and dates

Canonical records are positive integer paise with a unique transaction ID within one merchant.
Only current SUCCESS records contribute to collections/count/average. PENDING, FAILED and
REFUNDED are excluded; refunds are not subtracted a second time. Changes to current statuses
can change historical reports; immutable settlement snapshots are not reconstructed.

Report start/end dates are inclusive in the merchant timezone. Inputs may include up to 90 days
of historical lookback before the report starts. Missing/partial coverage stays unknown. A complete
day explicitly declared with zero recorded transactions contributes a known zero. Current/future
days never train a baseline even if their coverage is incorrectly declared complete.

## Metrics and trends

Money sums are integer arithmetic. Positive averages are rounded half-up to the nearest paise.
Empty successful activity returns average=null. Daily points include observed records and declared
complete zero days; absent unknown days are omitted rather than inserted as zero.

Slow-weekday comparisons need at least three complete observations per eligible weekday and two
eligible weekdays to compare. Weekday indices use Monday=0 through Sunday=6. Below-mean weekday collections are descriptive, not a causal diagnosis.
Average-value change compares the latest two consecutive complete seven-calendar-day windows,
requiring at least five successful payments in each. The default alert threshold is 10%, configurable through the analytics API as a whole percentage from 1-100;
insufficient coverage produces no confident comparison. Unknown days are not skipped to manufacture
consecutive windows.

## Forecasting and evaluation

The forecast is the mean recorded collections of earlier complete days sharing the predicted
weekday. At least 28 complete training days and three observations for each predicted weekday
are required. Horizon is 1-14 days. Predictions are rounded to integer paise. No invented confidence
interval or annual seasonality is displayed.

Evaluation holds out the final seven consecutive complete calendar days. Both weekday and flat
mean baselines train strictly before the holdout. Returned dates, actuals, predictions, training
count, and MAE permit independent inspection. MAE is reported in paise to two decimals. Missing
holdout days or insufficient earlier training produce INSUFFICIENT_DATA, not an accuracy score.

### Evidence for forecasting and evaluation

Tests use labelled synthetic inputs; no merchant accuracy or benefit is claimed. Independent checks:
canonical totals (850000 paise, six successes, average 141667); half-up edge case (1 and 2 paise average
to 2); merchant-local midnight and inclusive windows; complete zero days versus missing days; current days
excluded from training; a 35-day weekly pattern (28 training and 7 holdout days) giving weekday MAE 0 versus
flat-baseline MAE 17142.86 paise, which only shows the algorithm works on a deliberately periodic series;
changing only held-out amounts leaves predictions unchanged and changes the error; missing coverage,
insufficient history, duplicates, mixed merchants and invalid amounts; recommendations preserve configured
terms and never create or activate campaigns; English/Hindi amounts match the metrics; provider timeouts or
malformed output keep the deterministic fallback. Evaluation uses current transaction statuses. A real
merchant study, data reconciliation and native-language review have not been done.

## Recommendations and summaries

Suggestions copy the merchant's validated saved type, rule parameters, fixed reward cost, cap and
duration. Successful recorded activity and explicit settings are required. Sufficiency here means
that the configured rule can be proposed, not that effectiveness is statistically proven. The
backend still creates drafts and requires separate merchant approval and activation.

English/Hindi summaries render only calculated amounts, counts and dates. Optional external
style selection cannot supply arbitrary facts or amounts. Missing keys, invalid output and provider
errors preserve the deterministic fallback. No provider is configured or contacted by default.

## Customer insights (segments, churn, payment-behaviour indicator)

Code: `analytics/merchantmind_analytics/insights/`. Pure functions, rule version
`insights-1.0.0`. All thresholds are **starting policy values, not validated predictions**; see
`docs/research/merchant-segmentation-credit-scoring.md` for the evidence and its gaps, and
`docs/research/churn-benchmark.md` for the public-data backtest.

**Visits.** Distinct local (Asia/Kolkata) days with at least one non-voided sale. Voided sales never
count; a refund-only visit is not a purchase.

**Churn.** Expected gap = the customer's median gap, shrunk toward the shop's typical gap
(weight 2) when they have few visits. WATCH at 3x expected and at least 14 days away (3+ visits);
LIKELY_LOST at 4.5x and at least 30 days away (4+ visits). Fewer than 3 visits is UNKNOWN. A
shop-wide footfall drop (last 14 days under half the prior average) softens LIKELY_LOST to WATCH.
Wording is "not seen recently" with the customer's own numbers, never a percentage.

**Segments.** CHAMPION, LOYAL, NEW, ONE_TIME, AT_RISK, LAPSED, NO_PURCHASES, relative to the
shop. Silence is judged first, so a frequent buyer who went quiet is AT_RISK, never CHAMPION.
Below 25 buying customers results are labelled provisional.

**Payment-behaviour indicator** (not a credit score; advisory, per merchant, never shared).
- Repayments settle the oldest open charge first (FIFO), only against charges that existed on the
  repayment date. Reversed charges and reversed repayments are removed first. No due date means a
  30-day term.
- Open disputed charges are excluded from overdue and lateness and shown as a reason.
- Needs 3 fully repaid charges and 30 days of history; otherwise INSUFFICIENT_DATA with no score
  (a balance over 90 days overdue is still reported HIGH, as a fact).
- Points out of 100: on-time share 35 (shrunk: (on_time+2)/(n+3)), current overdue age 30,
  average lateness 15, disputes 10, history 5, balance vs limit 5. Score shown in steps of 5.
  Bands: LOW risk 70+, MEDIUM 40-69, HIGH below 40. Over 90 days overdue forces HIGH; half or
  more charges disputed caps at MEDIUM. Top three point losses become the reason codes.
- Suggested limit = min(1.5 x the 80th-percentile repaid charge from the last 12 months
  (excluding charges repaid over 30 days late), 2 x median monthly spend, merchant exposure cap),
  rounded down to Rs 100; held (none) when HIGH or over 60 days overdue.
- The sale-screen warning is one line, never blocking, shown only for HIGH, 30+ days overdue, or
  a sale above the suggested limit, and not at all for owner-trusted customers.

Public-data backtest: `docs/research/churn-benchmark.md` (generated by `scripts/benchmark_churn.py`).

Not established: churn multipliers, weights, band cut-offs and the limit multiplier have no
published validation; no kirana data was available; Hindi wording needs native review.
