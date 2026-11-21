from dataclasses import dataclass
from datetime import date, datetime
from itertools import pairwise
from zoneinfo import ZoneInfo

RULE_VERSION = "insights-1.0.0"
DEFAULT_TIMEZONE = "Asia/Kolkata"


@dataclass(frozen=True)
class Purchase:
    """One recorded sale to an identified customer. Voided sales are ignored."""

    customer_id: str
    at: datetime
    amount_paise: int
    voided: bool = False


def median(values):
    ordered = sorted(values)
    if not ordered:
        raise ValueError("median of empty sequence")
    middle = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2


def local_date(moment: datetime, timezone: str = DEFAULT_TIMEZONE) -> date:
    if moment.tzinfo is None:
        raise ValueError("Timestamps must be timezone-aware")
    return moment.astimezone(ZoneInfo(timezone)).date()


def visit_dates(purchases, timezone: str = DEFAULT_TIMEZONE):
    """Distinct local visit days per customer, oldest first. Voided sales are excluded."""
    visits: dict[str, set[date]] = {}
    for purchase in purchases:
        if purchase.voided or purchase.amount_paise <= 0:
            continue
        visits.setdefault(purchase.customer_id, set()).add(
            local_date(purchase.at, timezone)
        )
    return {customer: sorted(days) for customer, days in visits.items()}


def gaps_in_days(days):
    return [(later - earlier).days for earlier, later in pairwise(days)]
