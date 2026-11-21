"""Payment-behaviour indicator from one customer's own credit ledger.

Advisory only: it describes how this customer has repaid this shop, never decides credit, never
leaves the merchant, and is not a credit-bureau score. Weights, bands and the limit rule are
expert-set starting policy (see docs/analytics-methodology.md) pending calibration on real ledgers.

Ledger semantics follow the database: CHARGE has a positive delta, REPAYMENT a negative delta and
REVERSAL cancels an earlier event by id. Repayments settle the oldest open charge first (FIFO),
only against charges that already existed on the repayment date.
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from math import ceil

from ..context import money_text
from .common import DEFAULT_TIMEZONE, RULE_VERSION, local_date

DEFAULT_TERM_DAYS = 30
MIN_CLOSED_CHARGES = 3
MIN_TENURE_DAYS = 30
LIMIT_MULTIPLE_NUM, LIMIT_MULTIPLE_DEN = 3, 2  # 1.5x the anchor
LIMIT_ROUND_PAISE = 10_000  # round down to whole Rs 100
QUALIFYING_MAX_LATE_DAYS = 30
BAND_LOW_AT, BAND_MEDIUM_AT = 70, 40
MAX_POINTS = {
    "on_time": 35,
    "overdue": 30,
    "lateness": 15,
    "disputes": 10,
    "history": 5,
    "limit": 5,
}

DISCLAIMER_EN = "Based only on your own records. A guide, not a decision and not a credit-bureau score."
DISCLAIMER_HI = (
    "केवल आपके अपने रिकॉर्ड पर आधारित। यह एक सुझाव है, फ़ैसला या क्रेडिट-ब्यूरो स्कोर नहीं।"
)
BAND_LABELS = {
    "LOW": ("Usually pays on time", "आमतौर पर समय पर चुकाते हैं"),
    "MEDIUM": ("Sometimes late", "कभी-कभी देर करते हैं"),
    "HIGH": ("Often late or overdue", "अक्सर देर या बकाया"),
    "INSUFFICIENT_DATA": ("Not enough history yet", "अभी पर्याप्त इतिहास नहीं"),
}


@dataclass(frozen=True)
class CreditEvent:
    event_id: str
    kind: str  # CHARGE | REPAYMENT | REVERSAL
    delta_paise: int
    at: datetime
    due_date: date | None = None
    reverses_id: str | None = None


def _percentile(values, percent):
    ordered = sorted(values)
    return ordered[max(1, ceil(percent * len(ordered) / 100)) - 1]


def _settle(events, today, timezone):
    """Time-aware FIFO. Returns charge records with allocations, reversals removed."""
    live = [e for e in events if local_date(e.at, timezone) <= today]
    reversed_ids = {e.reverses_id for e in live if e.kind == "REVERSAL"}
    charges = sorted(
        (e for e in live if e.kind == "CHARGE" and e.event_id not in reversed_ids),
        key=lambda e: (e.at, e.event_id),
    )
    repayments = sorted(
        (e for e in live if e.kind == "REPAYMENT" and e.event_id not in reversed_ids),
        key=lambda e: (e.at, e.event_id),
    )
    records = []
    for charge in charges:
        opened = local_date(charge.at, timezone)
        records.append(
            {
                "id": charge.event_id,
                "at": charge.at,
                "opened": opened,
                "amount": charge.delta_paise,
                "remaining": charge.delta_paise,
                "due": charge.due_date or opened + timedelta(days=DEFAULT_TERM_DAYS),
                "allocations": [],
            }
        )
    for payment in repayments:
        left = -payment.delta_paise
        paid_on = local_date(payment.at, timezone)
        for record in records:
            if left <= 0:
                break
            if record["remaining"] > 0 and record["at"] <= payment.at:
                used = min(left, record["remaining"])
                record["remaining"] -= used
                left -= used
                record["allocations"].append((paid_on, used))
    return records


def _facts(records, disputed, today):
    counted = [r for r in records if r["id"] not in disputed]
    closed = [r for r in counted if r["remaining"] == 0 and r["allocations"]]
    on_time = sum(1 for r in closed if max(d for d, _ in r["allocations"]) <= r["due"])
    repaid_total = sum(a for r in counted for _, a in r["allocations"])
    weighted_late = sum(
        min(max((d - r["due"]).days, 0), 60) * a
        for r in counted
        for d, a in r["allocations"]
    )
    open_overdue = [
        (today - r["due"]).days
        for r in counted
        if r["remaining"] > 0 and today > r["due"]
    ]
    overdue_paise = sum(
        r["remaining"] for r in counted if r["remaining"] > 0 and today > r["due"]
    )
    recent_cut = today - timedelta(days=180)
    rolled = any(d > 30 for d in open_overdue) or any(
        (paid - r["due"]).days > 30
        for r in counted
        for paid, _ in r["allocations"]
        if paid >= recent_cut
    )
    year_cut = today - timedelta(days=365)
    qualifying = [
        r["amount"]
        for r in closed
        if r["opened"] >= year_cut
        and (max(d for d, _ in r["allocations"]) - r["due"]).days
        <= QUALIFYING_MAX_LATE_DAYS
    ]
    return {
        "charges": len(records),
        "closed_charges": len(closed),
        "on_time_closed": on_time,
        "avg_days_late": round(weighted_late / repaid_total, 1)
        if repaid_total
        else 0.0,
        "outstanding_paise": sum(r["remaining"] for r in records),
        "overdue_paise": overdue_paise,
        "max_days_overdue": max(open_overdue, default=0),
        "disputed_charges": len([r for r in records if r["id"] in disputed]),
        "tenure_days": (today - records[0]["opened"]).days if records else 0,
        "rolled_past_30_days": rolled,
        "_qualifying": qualifying,
    }


def _suggest_limit(facts, median_monthly_spend_paise, exposure_cap_paise):
    if not facts["_qualifying"]:
        return None
    limit = (
        _percentile(facts["_qualifying"], 80) * LIMIT_MULTIPLE_NUM // LIMIT_MULTIPLE_DEN
    )
    if median_monthly_spend_paise:
        limit = min(limit, 2 * median_monthly_spend_paise)
    if exposure_cap_paise:
        limit = min(limit, exposure_cap_paise)
    limit = limit // LIMIT_ROUND_PAISE * LIMIT_ROUND_PAISE
    return limit or None


def _points(facts, limit):
    n_closed = facts["closed_charges"]
    shrunk = (facts["on_time_closed"] + 2) / (n_closed + 3)
    days = facts["max_days_overdue"]
    overdue = (
        30
        if days <= 0
        else 20
        if days <= 30
        else 10
        if days <= 60
        else 3
        if days <= 90
        else 0
    )
    share = facts["disputed_charges"] / facts["charges"] if facts["charges"] else 0
    outstanding = facts["outstanding_paise"]
    if limit:
        pressure = min(1.0, max(0.0, (outstanding / limit - 0.5) / 0.5))
        limit_points = 5 * (1 - pressure)
    else:
        limit_points = 5 if outstanding == 0 else 2.5
    return {
        "on_time": MAX_POINTS["on_time"] * shrunk,
        "overdue": overdue,
        "lateness": MAX_POINTS["lateness"] * (1 - min(facts["avg_days_late"], 60) / 60),
        "disputes": MAX_POINTS["disputes"] * (1 - min(1.0, share * 2)),
        "history": MAX_POINTS["history"] * min(1.0, n_closed / 10),
        "limit": limit_points,
    }


def _reasons(points, facts):
    n = facts["closed_charges"]
    texts = {
        "on_time": (
            "LATE_REPAYMENTS",
            f"{n - facts['on_time_closed']} of {n} paid charges were repaid after the due date.",
            f"{n} में से {n - facts['on_time_closed']} चुकाए गए उधार देर से चुकाए गए।",
        ),
        "overdue": (
            "OVERDUE_NOW",
            f"{money_text(facts['overdue_paise'])} is overdue; the oldest by {facts['max_days_overdue']} days.",
            f"{money_text(facts['overdue_paise'])} बकाया है; सबसे पुराना {facts['max_days_overdue']} दिन से।",
        ),
        "lateness": (
            "LATE_ON_AVERAGE",
            f"Repayments are on average {facts['avg_days_late']} days late.",
            f"चुकौती औसतन {facts['avg_days_late']} दिन देर से होती है।",
        ),
        "disputes": (
            "DISPUTED_CHARGES",
            f"{facts['disputed_charges']} charge(s) disputed by the customer.",
            f"{facts['disputed_charges']} उधार पर ग्राहक ने आपत्ति जताई है।",
        ),
        "history": (
            "SHORT_HISTORY",
            f"Only {n} paid charge(s) so far.",
            f"अब तक केवल {n} उधार चुकाए गए हैं।",
        ),
        "limit": (
            "NEAR_LIMIT",
            "Current balance is close to the suggested limit.",
            "मौजूदा बकाया सुझाई गई सीमा के करीब है।",
        ),
    }
    losses = sorted(
        ((MAX_POINTS[key] - value, key) for key, value in points.items()), reverse=True
    )
    return [
        {
            "code": texts[key][0],
            "points_lost": round(loss),
            "message_en": texts[key][1],
            "message_hi": texts[key][2],
        }
        for loss, key in losses
        if loss >= 3
    ][:3]


def payment_behavior_indicator(
    events,
    *,
    as_of: datetime,
    disputed_charge_ids=frozenset(),
    median_monthly_spend_paise: int | None = None,
    exposure_cap_paise: int | None = None,
    timezone: str = DEFAULT_TIMEZONE,
) -> dict:
    today = local_date(as_of, timezone)
    records = _settle(events, today, timezone)
    facts = _facts(records, set(disputed_charge_ids), today)
    qualifying = facts.pop("_qualifying")
    base = {
        "rule_version": RULE_VERSION,
        "as_of": today.isoformat(),
        "facts": facts,
        "basis_charges": facts["closed_charges"],
        "disclaimer_en": DISCLAIMER_EN,
        "disclaimer_hi": DISCLAIMER_HI,
    }
    if (
        facts["closed_charges"] < MIN_CLOSED_CHARGES
        or facts["tenure_days"] < MIN_TENURE_DAYS
    ):
        stuck = facts["max_days_overdue"] > 90
        # No score without history, but a plain fact (over 90 days overdue) is still reported.
        return _with_labels(
            base
            | {
                "status": "INSUFFICIENT_DATA",
                "band": "HIGH" if stuck else "INSUFFICIENT_DATA",
                "score": None,
                "reasons": [
                    _override(
                        "OVERDUE_OVER_90",
                        "Overdue for more than 90 days.",
                        "90 दिन से अधिक बकाया।",
                    )
                ]
                if stuck
                else [],
                "suggested_limit_paise": None,
                "limit_action": "HOLD" if stuck else "STARTER_NEEDED",
            }
        )
    limit = _suggest_limit(
        {"_qualifying": qualifying}, median_monthly_spend_paise, exposure_cap_paise
    )
    points = _points(facts, limit)
    score = min(100, int(sum(points.values()) / 5 + 0.5) * 5)
    band = (
        "LOW"
        if score >= BAND_LOW_AT
        else "MEDIUM"
        if score >= BAND_MEDIUM_AT
        else "HIGH"
    )
    reasons = _reasons(points, facts)
    share = facts["disputed_charges"] / facts["charges"]
    if facts["max_days_overdue"] > 90 and band != "HIGH":
        band = "HIGH"
        reasons.insert(
            0,
            _override(
                "OVERDUE_OVER_90",
                "Overdue for more than 90 days.",
                "90 दिन से अधिक बकाया।",
            ),
        )
    if share >= 0.5 and band == "LOW":
        band = "MEDIUM"
        reasons.insert(
            0,
            _override(
                "MANY_DISPUTES", "Many charges are disputed.", "कई उधार विवादित हैं।"
            ),
        )
    hold = band == "HIGH" or facts["max_days_overdue"] > 60
    action = "HOLD" if hold else ("SUGGESTED" if limit else "STARTER_NEEDED")
    return _with_labels(
        base
        | {
            "status": "SCORED",
            "band": band,
            "score": score,
            "reasons": reasons[:3],
            "suggested_limit_paise": None if hold else limit,
            "limit_action": action,
        }
    )


def _override(code, en, hi):
    return {"code": code, "points_lost": 0, "message_en": en, "message_hi": hi}


def _with_labels(result):
    result["band_label_en"], result["band_label_hi"] = BAND_LABELS[result["band"]]
    return result


def credit_warning(
    indicator: dict, requested_amount_paise: int, *, trusted: bool = False
):
    """A rare, one-line, never-blocking warning for the credit sale screen, or None."""
    if trusted or requested_amount_paise <= 0:
        return None
    facts = indicator["facts"]
    code = None
    if indicator["band"] == "HIGH":
        code, en, hi = (
            "HIGH_RISK_BAND",
            "This customer is often late or overdue. You can still continue.",
            "यह ग्राहक अक्सर देर करता है या बकाया है। आप फिर भी जारी रख सकते हैं।",
        )
    elif facts["overdue_paise"] > 0 and facts["max_days_overdue"] >= 30:
        code, en, hi = (
            "OLD_OVERDUE",
            f"{money_text(facts['overdue_paise'])} is overdue for {facts['max_days_overdue']} days.",
            f"{money_text(facts['overdue_paise'])} {facts['max_days_overdue']} दिन से बकाया है।",
        )
    elif (
        indicator["limit_action"] == "SUGGESTED"
        and facts["outstanding_paise"] + requested_amount_paise
        > indicator["suggested_limit_paise"]
    ):
        code, en, hi = (
            "ABOVE_SUGGESTED_LIMIT",
            f"This would take the balance above {money_text(indicator['suggested_limit_paise'])}.",
            f"इससे बकाया {money_text(indicator['suggested_limit_paise'])} से ऊपर हो जाएगा।",
        )
    if code is None:
        return None
    return {"code": code, "message_en": en, "message_hi": hi, "blocking": False}
