"""Churn heuristic: how long since the last visit compared with the customer's own rhythm.

Policy values (unvalidated starting points, see docs): WATCH at 3x and LIKELY_LOST at 4.5x the
expected gap, at least 14 / 30 days away, 3 / 4 visits needed. The expected gap is the customer's
median gap shrunk toward the merchant's typical gap when the customer has few visits.
"""

from datetime import date, timedelta

from .common import RULE_VERSION, gaps_in_days, median

WATCH_RATIO = 3.0
LOST_RATIO = 4.5
WATCH_MIN_DAYS = 14
LOST_MIN_DAYS = 30
WATCH_MIN_VISITS = 3
LOST_MIN_VISITS = 4
SHRINK_WEIGHT = 2

LABELS = {
    "NORMAL": ("Regular", "नियमित"),
    "WATCH": ("Not seen recently", "हाल में नहीं आए"),
    "LIKELY_LOST": ("Not seen for a long time", "काफ़ी समय से नहीं आए"),
    "UNKNOWN": ("Not enough visits yet", "अभी पर्याप्त खरीदारी नहीं"),
}


def _confidence(visits: int, gaps: list[int]) -> str:
    if visits < 5:
        return "LOW"
    centre = median(gaps)
    spread = median([abs(g - centre) for g in gaps])
    if visits >= 8 and spread <= 0.75 * centre:
        return "HIGH"
    return "LOW" if spread > 1.5 * centre else "MEDIUM"


def churn_risk(
    visit_days: list[date],
    as_of: date,
    *,
    merchant_gap_days: float | None = None,
    slowdown: bool = False,
) -> dict:
    days = sorted(set(visit_days))
    days_away = (as_of - days[-1]).days if days else None
    if days_away is not None and days_away < 0:
        raise ValueError("as_of cannot be earlier than the last visit")
    result = {
        "rule_version": RULE_VERSION,
        "state": "UNKNOWN",
        "visits": len(days),
        "usual_gap_days": None,
        "days_away": days_away,
        "confidence": "LOW",
        "reason_code": "TOO_FEW_VISITS",
    }
    if len(days) < WATCH_MIN_VISITS:
        return _finish(result)
    gaps = gaps_in_days(days)
    own = median(gaps)
    weight = len(gaps)
    expected = (
        own
        if merchant_gap_days is None
        else (weight * own + SHRINK_WEIGHT * merchant_gap_days)
        / (weight + SHRINK_WEIGHT)
    )
    expected = max(expected, 1.0)
    ratio = days_away / expected
    result.update(
        usual_gap_days=round(expected),
        confidence=_confidence(len(days), gaps),
        reason_code="WITHIN_USUAL_RHYTHM",
        state="NORMAL",
    )
    if (
        len(days) >= LOST_MIN_VISITS
        and ratio >= LOST_RATIO
        and days_away >= LOST_MIN_DAYS
        and not slowdown
    ):
        result.update(state="LIKELY_LOST", reason_code="LONG_ABSENCE")
    elif ratio >= WATCH_RATIO and days_away >= WATCH_MIN_DAYS:
        result.update(state="WATCH", reason_code="LONGER_THAN_USUAL")
        if slowdown and ratio >= LOST_RATIO:
            result["reason_code"] = "LONG_ABSENCE_DURING_SLOWDOWN"
    return _finish(result)


def _finish(result: dict) -> dict:
    label_en, label_hi = LABELS[result["state"]]
    result["label_en"], result["label_hi"] = label_en, label_hi
    gap, away = result["usual_gap_days"], result["days_away"]
    if result["state"] in {"WATCH", "LIKELY_LOST"}:
        result["message_en"] = (
            f"Usually buys every ~{gap} days; hasn't visited for {away} days."
        )
        result["message_hi"] = f"आमतौर पर हर ~{gap} दिन में खरीदते हैं; {away} दिन से नहीं आए।"
    elif result["state"] == "NORMAL":
        result["message_en"] = (
            f"Usually buys every ~{gap} days; last visit {away} days ago."
        )
        result["message_hi"] = (
            f"आमतौर पर हर ~{gap} दिन में खरीदते हैं; आख़िरी बार {away} दिन पहले।"
        )
    else:
        result["message_en"] = (
            "Fewer than 3 visits recorded, so no pattern is shown yet."
        )
        result["message_hi"] = "3 से कम खरीदारी दर्ज है, इसलिए अभी कोई पैटर्न नहीं दिखता।"
    return result


def merchant_slowdown(visits_by_customer: dict[str, list[date]], as_of: date) -> bool:
    """True when the shop's whole footfall fell sharply (festival lull, closure, season).

    Compares distinct customer-visits in the last 14 days with the average of the previous
    four 14-day periods. Needs a reasonable baseline (at least 5 visits per period).
    """
    recent_start = as_of - timedelta(days=13)
    recent = 0
    prior = [0, 0, 0, 0]
    for days in visits_by_customer.values():
        for day in days:
            if recent_start <= day <= as_of:
                recent += 1
                continue
            age = (recent_start - day).days - 1
            if 0 <= age < 56:
                prior[age // 14] += 1
    baseline = sum(prior) / 4
    return baseline >= 5 and recent < 0.5 * baseline
