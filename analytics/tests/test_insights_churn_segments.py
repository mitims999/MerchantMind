"""Labelled synthetic fixtures: they check code behaviour, not real shop outcomes."""

from datetime import UTC, datetime, timedelta

import pytest
from hypothesis import given
from hypothesis import strategies as st
from merchantmind_analytics.insights import (
    churn_risk,
    merchant_slowdown,
    segment_customers,
)
from merchantmind_analytics.insights.common import Purchase
from merchantmind_analytics.synthetic import generate_buyers

AS_OF = datetime(2026, 11, 19, 12, 0, tzinfo=UTC)
TODAY = AS_OF.date()


def days_ago(*offsets):
    return sorted(TODAY - timedelta(days=o) for o in offsets)


def buys(customer, *offsets, amount=50_000):
    return [
        Purchase(
            customer,
            datetime.combine(TODAY - timedelta(days=o), datetime.min.time(), UTC)
            + timedelta(hours=6),
            amount,
        )
        for o in offsets
    ]


# ---- churn ---------------------------------------------------------------


def test_too_few_visits_is_unknown_not_a_guess():
    result = churn_risk(days_ago(100, 90), TODAY)
    assert result["state"] == "UNKNOWN"
    assert result["reason_code"] == "TOO_FEW_VISITS"


def test_regular_customer_within_rhythm_is_normal():
    result = churn_risk(days_ago(35, 28, 21, 14, 7), TODAY)
    assert result["state"] == "NORMAL"
    assert result["usual_gap_days"] == 7


def test_watch_needs_ratio_and_minimum_days():
    # usual gap 7: 21+ days away is 3x; but must also be >= 14 days.
    assert churn_risk(days_ago(49, 42, 35, 28, 21), TODAY)["state"] == "WATCH"
    # daily buyer (1-day gaps) who vanished for 20 days is flagged: far beyond 3x and past 14 days
    assert churn_risk(days_ago(50, 49, 48, 47, 20), TODAY)["state"] == "WATCH"
    # a daily buyer 5 days away is 5x their gap, but under the 14-day floor, so still normal
    assert (
        churn_risk(days_ago(14, 13, 12, 11, 10, 9, 8, 7, 6, 5), TODAY)["state"]
        == "NORMAL"
    )


def test_likely_lost_needs_four_visits_and_long_absence():
    four = days_ago(120, 113, 106, 99)  # gap 7, away 99 days
    assert churn_risk(four, TODAY)["state"] == "LIKELY_LOST"
    three = days_ago(120, 113, 106)
    assert churn_risk(three, TODAY)["state"] == "WATCH"  # capped below LIKELY_LOST


def test_shrinkage_pulls_few_visit_customer_toward_merchant_gap():
    visits = days_ago(60, 59, 58)  # own gap 1 day
    plain = churn_risk(visits, TODAY)["usual_gap_days"]
    shrunk = churn_risk(visits, TODAY, merchant_gap_days=30)["usual_gap_days"]
    assert plain == 1 and shrunk > plain


def test_slowdown_softens_likely_lost():
    four = days_ago(120, 113, 106, 99)
    softened = churn_risk(four, TODAY, slowdown=True)
    assert softened["state"] == "WATCH"


def test_messages_show_personal_numbers_not_percentages():
    result = churn_risk(days_ago(49, 42, 35, 28, 21), TODAY)
    assert "~7 days" in result["message_en"] and "21 days" in result["message_en"]
    assert "%" not in result["message_en"] + result["message_hi"]


def test_future_as_of_is_rejected():
    with pytest.raises(ValueError):
        churn_risk(days_ago(-5, 10, 20), TODAY)


@given(
    st.lists(st.integers(1, 300), min_size=3, max_size=15, unique=True),
    st.integers(0, 60),
)
def test_churn_state_never_improves_with_longer_absence(offsets, extra):
    base = churn_risk(sorted(TODAY - timedelta(days=o + 0) for o in offsets), TODAY)
    later = churn_risk(
        sorted(TODAY - timedelta(days=o + 0) for o in offsets),
        TODAY + timedelta(days=extra),
    )
    order = ["UNKNOWN", "NORMAL", "WATCH", "LIKELY_LOST"]
    assert order.index(later["state"]) >= order.index(base["state"])


def test_merchant_slowdown_detects_sharp_drop():
    busy = {f"c{i}": days_ago(*range(15, 70, 4)) for i in range(10)}
    assert merchant_slowdown(busy, TODAY) is True
    steady = {f"c{i}": days_ago(*range(0, 70, 4)) for i in range(10)}
    assert merchant_slowdown(steady, TODAY) is False
    assert merchant_slowdown({"x": days_ago(1)}, TODAY) is False  # too little baseline


# ---- segments ------------------------------------------------------------


def test_voided_sales_and_refund_only_visits_do_not_count():
    sales = buys("a", 100, 90) + [Purchase("a", AS_OF, 50_000, voided=True)]
    result = segment_customers(sales, as_of=AS_OF)
    assert (
        result["customers"]["a"]["last_visit"]
        == (TODAY - timedelta(days=90)).isoformat()
    )


def test_no_purchase_customers_are_listed():
    result = segment_customers(buys("a", 3), customer_ids=["a", "ghost"], as_of=AS_OF)
    assert result["customers"]["ghost"]["segment"] == "NO_PURCHASES"
    assert result["counts"]["NO_PURCHASES"] == 1


def test_frequent_buyer_gone_quiet_is_at_risk_not_champion():
    # visits every 2 days for a while, then silent for 30 days.
    result = segment_customers(buys("quiet", *range(31, 90, 2)), as_of=AS_OF)
    assert result["customers"]["quiet"]["segment"] in {"AT_RISK", "LAPSED"}


def test_champion_is_frequent_high_spend_and_recent():
    sales = buys("star", *range(0, 60, 5), amount=90_000) + buys(
        "meh", 2, 40, amount=10_000
    )
    result = segment_customers(sales, as_of=AS_OF)
    assert result["customers"]["star"]["segment"] == "CHAMPION"
    assert result["customers"]["meh"]["segment"] != "CHAMPION"


def test_one_time_vs_new():
    result = segment_customers(buys("fresh", 5) + buys("old", 150), as_of=AS_OF)
    assert result["customers"]["fresh"]["segment"] == "NEW"
    assert result["customers"]["old"]["segment"] == "ONE_TIME"


def test_small_shop_is_marked_provisional():
    result = segment_customers(buys("a", 3, 10, 17), as_of=AS_OF)
    assert result["provisional"] is True
    assert any("provisional" in note for note in result["limitations"])


def test_naive_timestamps_rejected():
    with pytest.raises(ValueError):
        segment_customers([Purchase("a", datetime(2026, 1, 1), 1000)], as_of=AS_OF)


def test_invalid_window_rejected():
    with pytest.raises(ValueError):
        segment_customers([], as_of=AS_OF, window_days=3)


def test_synthetic_shop_ground_truth():
    purchases, truth = generate_buyers(seed=7, as_of=AS_OF)
    result = segment_customers(purchases, customer_ids=list(truth), as_of=AS_OF)
    segs = {c: result["customers"][c]["segment"] for c in truth}
    for customer, kind in truth.items():
        if kind == "REGULAR":
            assert segs[customer] in {"CHAMPION", "LOYAL"}, (customer, segs[customer])
        if kind == "LAPSING":
            assert segs[customer] in {"AT_RISK", "LAPSED"}, (customer, segs[customer])
        if kind == "ONE_TIME":
            assert segs[customer] in {"ONE_TIME", "LAPSED"}, (customer, segs[customer])
        if kind == "NEW":
            assert segs[customer] in {"NEW", "LOYAL", "CHAMPION"}, (
                customer,
                segs[customer],
            )


def test_segmentation_is_deterministic():
    purchases, truth = generate_buyers(seed=3, as_of=AS_OF)
    first = segment_customers(purchases, list(truth), as_of=AS_OF)
    second = segment_customers(list(reversed(purchases)), list(truth), as_of=AS_OF)
    assert first == second
