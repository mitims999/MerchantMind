"""Rule-based customer segments, relative to each merchant's own customers.

Segments: CHAMPION, LOYAL, NEW, ONE_TIME, AT_RISK, LAPSED, NO_PURCHASES. Silence is judged first
(via the churn rule), so a frequent buyer who went quiet is AT_RISK, never CHAMPION. Below
PROVISIONAL_BELOW active buyers the result is labelled provisional.
"""

from collections import Counter
from datetime import datetime, timedelta
from math import ceil

from .churn import churn_risk, merchant_slowdown
from .common import (
    DEFAULT_TIMEZONE,
    RULE_VERSION,
    gaps_in_days,
    local_date,
    median,
    visit_dates,
)

PROVISIONAL_BELOW = 25
NEW_DAYS = 30
MIN_MERCHANT_GAP_DAYS = 7
ABSOLUTE_LAPSE_DAYS = 120
CHAMPION_MIN_WINDOW_VISITS = 4
SEGMENTS = ["CHAMPION", "LOYAL", "NEW", "ONE_TIME", "AT_RISK", "LAPSED", "NO_PURCHASES"]


def _percentile(sorted_values, percent):
    """Nearest-rank percentile on an already sorted, non-empty list."""
    rank = max(1, ceil(percent * len(sorted_values) / 100))
    return sorted_values[rank - 1]


def segment_customers(
    purchases,
    customer_ids=None,
    *,
    as_of: datetime,
    timezone: str = DEFAULT_TIMEZONE,
    window_days: int = 90,
) -> dict:
    if not 7 <= window_days <= 365:
        raise ValueError("window_days must be between 7 and 365")
    purchases = [p for p in purchases if not p.voided and p.amount_paise > 0]
    today = local_date(as_of, timezone)
    visits = visit_dates(purchases, timezone)
    window_start = today - timedelta(days=window_days - 1)
    spend: Counter = Counter()
    for purchase in purchases:
        if window_start <= local_date(purchase.at, timezone) <= today:
            spend[purchase.customer_id] += purchase.amount_paise

    pooled = [gap for days in visits.values() for gap in gaps_in_days(days)]
    merchant_gap = max(median(pooled), MIN_MERCHANT_GAP_DAYS) if pooled else None
    slowdown = merchant_slowdown(visits, today)

    window_visits = {
        c: sum(1 for d in days if window_start <= d <= today)
        for c, days in visits.items()
    }
    active_buyers = len(visits)
    provisional = active_buyers < PROVISIONAL_BELOW
    in_window = sorted(v for v in window_visits.values() if v > 0)
    in_window_spend = sorted(v for v in spend.values() if v > 0)
    frequency_bar = CHAMPION_MIN_WINDOW_VISITS
    spend_bar = 0
    if not provisional and in_window:
        frequency_bar = max(CHAMPION_MIN_WINDOW_VISITS, _percentile(in_window, 75))
    if in_window_spend:
        spend_bar = median(in_window_spend)

    rows = {}
    everyone = set(customer_ids or []) | set(visits)
    for customer in sorted(everyone):
        days = visits.get(customer, [])
        churn = churn_risk(
            days, today, merchant_gap_days=merchant_gap, slowdown=slowdown
        )
        rows[customer] = {
            "segment": _classify(
                days,
                today,
                churn,
                window_visits.get(customer, 0),
                spend.get(customer, 0),
                frequency_bar,
                spend_bar,
            ),
            "visits": len(days),
            "last_visit": days[-1].isoformat() if days else None,
            "days_since_last": (today - days[-1]).days if days else None,
            "window_visits": window_visits.get(customer, 0),
            "window_spend_paise": spend.get(customer, 0),
            "churn": churn,
        }
    counts = Counter(row["segment"] for row in rows.values())
    limitations = [
        "Segments are starting rules relative to this shop, not validated predictions.",
        "A customer who also shops elsewhere may look quieter than they really are.",
    ]
    if provisional:
        limitations.append(
            f"Fewer than {PROVISIONAL_BELOW} customers have bought, so segments are provisional."
        )
    if slowdown:
        limitations.append(
            "Shop-wide footfall is down; long-absence alerts are softened."
        )
    return {
        "rule_version": RULE_VERSION,
        "as_of": today.isoformat(),
        "window_days": window_days,
        "provisional": provisional,
        "active_buyers": active_buyers,
        "merchant_typical_gap_days": None
        if merchant_gap is None
        else round(merchant_gap),
        "slowdown": slowdown,
        "counts": {name: counts.get(name, 0) for name in SEGMENTS},
        "customers": rows,
        "limitations": limitations,
    }


def _classify(
    days, today, churn, window_visits, window_spend, frequency_bar, spend_bar
):
    if not days:
        return "NO_PURCHASES"
    away = (today - days[-1]).days
    if churn["state"] == "LIKELY_LOST":
        return "LAPSED"
    if churn["state"] == "WATCH":
        return "AT_RISK"
    if len(days) == 1:
        # A single visit is never "lapsed": they simply have not returned (yet).
        return "NEW" if (today - days[0]).days <= NEW_DAYS else "ONE_TIME"
    if len(days) < 3 and away >= ABSOLUTE_LAPSE_DAYS:
        return "LAPSED"
    if (today - days[0]).days <= NEW_DAYS and len(days) <= 2:
        return "NEW"
    if window_visits >= frequency_bar and window_spend >= spend_bar:
        return "CHAMPION"
    return "LOYAL"
