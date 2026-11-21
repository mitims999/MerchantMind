"""Labelled synthetic ledgers: they check code behaviour, not real customer outcomes."""

from datetime import UTC, date, datetime, timedelta

from hypothesis import given, settings
from hypothesis import strategies as st
from merchantmind_analytics.insights import credit_warning, payment_behavior_indicator
from merchantmind_analytics.insights.payment_behavior import CreditEvent
from merchantmind_analytics.synthetic import generate_ledger

AS_OF = datetime(2026, 11, 19, 12, 0, tzinfo=UTC)
TODAY = AS_OF.date()


def at(day: date):
    return datetime(day.year, day.month, day.day, 6, 30, tzinfo=UTC)


def charge(cid, days_ago, amount=100_000, due_in=30):
    opened = TODAY - timedelta(days=days_ago)
    return CreditEvent(
        cid, "CHARGE", amount, at(opened), due_date=opened + timedelta(days=due_in)
    )


def repay(pid, days_ago, amount):
    return CreditEvent(pid, "REPAYMENT", -amount, at(TODAY - timedelta(days=days_ago)))


def history(n_on_time=4, spacing=45):
    events = []
    for i in range(n_on_time):
        opened = spacing * (n_on_time - i) + 20
        events += [charge(f"c{i}", opened), repay(f"p{i}", opened - 10, 100_000)]
    return events


def test_good_payer_scores_low_risk_and_gets_a_limit():
    result = payment_behavior_indicator(history(), as_of=AS_OF)
    assert result["status"] == "SCORED" and result["band"] == "LOW"
    assert result["score"] % 5 == 0  # coarse steps, no false precision
    assert result["limit_action"] == "SUGGESTED"
    assert result["suggested_limit_paise"] % 10_000 == 0
    assert result["suggested_limit_paise"] <= 150_000  # 1.5x the Rs 1,000 anchor


def test_not_enough_history_returns_facts_but_no_score():
    result = payment_behavior_indicator(
        [charge("c", 40), repay("p", 30, 100_000)], as_of=AS_OF
    )
    assert result["status"] == "INSUFFICIENT_DATA" and result["score"] is None
    assert (
        result["suggested_limit_paise"] is None
        and result["limit_action"] == "STARTER_NEEDED"
    )
    assert result["basis_charges"] == 1


def test_fifo_pays_oldest_charge_first():
    events = [
        charge("old", 100, 100_000),
        charge("new", 60, 100_000),
        repay("p", 20, 100_000),
    ]
    result = payment_behavior_indicator(events, as_of=AS_OF)
    assert result["facts"]["outstanding_paise"] == 100_000
    assert (
        result["facts"]["overdue_paise"] == 100_000
    )  # "new" is open and past its due date


def test_repayment_cannot_settle_a_future_charge():
    events = [repay("p", 50, 50_000), charge("c", 10, 100_000)]
    result = payment_behavior_indicator(events, as_of=AS_OF)
    assert result["facts"]["outstanding_paise"] == 100_000


def test_reversed_charge_and_reversed_repayment():
    base = history()
    events = base + [
        charge("bad", 15, 500_000),
        CreditEvent(
            "r1",
            "REVERSAL",
            -500_000,
            at(TODAY - timedelta(days=14)),
            reverses_id="bad",
        ),
    ]
    assert payment_behavior_indicator(events, as_of=AS_OF)["facts"]["charges"] == 4
    reopened = base + [
        CreditEvent(
            "r2", "REVERSAL", 100_000, at(TODAY - timedelta(days=1)), reverses_id="p0"
        )
    ]
    assert (
        payment_behavior_indicator(reopened, as_of=AS_OF)["facts"]["outstanding_paise"]
        == 100_000
    )


def test_events_after_as_of_are_ignored():
    future = history() + [charge("later", -5, 900_000)]
    now = payment_behavior_indicator(history(), as_of=AS_OF)
    assert payment_behavior_indicator(future, as_of=AS_OF)["facts"] == now["facts"]


def test_disputed_charge_is_excluded_from_overdue_but_visible():
    # newest charge (after every repayment in history), already past its due date
    events = history() + [charge("disp", 20, 200_000, due_in=5)]
    plain = payment_behavior_indicator(events, as_of=AS_OF)
    disputed = payment_behavior_indicator(
        events, as_of=AS_OF, disputed_charge_ids={"disp"}
    )
    assert plain["facts"]["overdue_paise"] == 200_000
    assert disputed["facts"]["overdue_paise"] == 0
    assert disputed["facts"]["disputed_charges"] == 1


def test_very_overdue_forces_high_band_and_holds_limit():
    # large old charge: FIFO leaves most of it open and far past due
    events = history(6) + [charge("stuck", 150, 1_000_000, due_in=0)]
    result = payment_behavior_indicator(events, as_of=AS_OF)
    assert result["status"] == "SCORED"
    assert result["band"] == "HIGH" and result["limit_action"] == "HOLD"
    assert result["suggested_limit_paise"] is None
    assert any(r["code"] == "OVERDUE_OVER_90" for r in result["reasons"])


def test_limit_is_capped_by_spend_and_exposure():
    plain = payment_behavior_indicator(history(), as_of=AS_OF)["suggested_limit_paise"]
    spend = payment_behavior_indicator(
        history(), as_of=AS_OF, median_monthly_spend_paise=20_000
    )
    cap = payment_behavior_indicator(history(), as_of=AS_OF, exposure_cap_paise=50_000)
    assert spend["suggested_limit_paise"] <= 40_000 < plain
    assert cap["suggested_limit_paise"] <= 50_000


def test_one_outlier_charge_does_not_inflate_the_limit():
    outlier = history(6) + [charge("big", 100, 5_000_000), repay("pbig", 90, 5_000_000)]
    result = payment_behavior_indicator(outlier, as_of=AS_OF)
    assert (
        result["suggested_limit_paise"] < 5_000_000
    )  # 80th percentile, not the maximum


def test_reasons_are_top_three_with_numbers():
    late = []
    for i in range(5):
        opened = 40 * (5 - i) + 30
        late += [
            charge(f"c{i}", opened),
            repay(f"p{i}", opened - 55, 100_000),
        ]  # ~25 days late
    result = payment_behavior_indicator(late, as_of=AS_OF)
    assert 1 <= len(result["reasons"]) <= 3
    assert result["reasons"][0]["code"] in {"LATE_REPAYMENTS", "LATE_ON_AVERAGE"}
    assert any(ch.isdigit() for ch in result["reasons"][0]["message_en"])


def test_synthetic_payer_archetypes():
    bands = {
        kind: payment_behavior_indicator(
            generate_ledger(5, kind, AS_OF)[0], as_of=AS_OF
        )
        for kind in ["GOOD", "LATE", "DEFAULTER"]
    }
    assert bands["GOOD"]["band"] == "LOW"
    assert bands["LATE"]["band"] in {"MEDIUM", "HIGH"}
    assert bands["DEFAULTER"]["band"] == "HIGH"


def test_disputer_ledger_reports_disputes():
    events, disputed = generate_ledger(5, "DISPUTER", AS_OF)
    result = payment_behavior_indicator(
        events, as_of=AS_OF, disputed_charge_ids=disputed
    )
    assert result["facts"]["disputed_charges"] == len(disputed) > 0
    assert result["band"] in {
        "LOW",
        "MEDIUM",
    }  # disputes alone never push straight to HIGH


def test_indicator_is_deterministic_and_order_independent():
    events, disputed = generate_ledger(9, "LATE", AS_OF)
    one = payment_behavior_indicator(events, as_of=AS_OF, disputed_charge_ids=disputed)
    two = payment_behavior_indicator(
        list(reversed(events)), as_of=AS_OF, disputed_charge_ids=disputed
    )
    assert one == two


@settings(max_examples=60, deadline=None)
@given(st.integers(0, 40), st.integers(0, 40))
def test_later_repayment_never_improves_the_score(delay_a, extra):
    def score(delay):
        events = []
        for i in range(5):
            opened = 45 * (5 - i) + 40
            events += [
                charge(f"c{i}", opened),
                repay(f"p{i}", opened - 30 - delay, 100_000),
            ]
        return payment_behavior_indicator(events, as_of=AS_OF)["score"]

    assert score(delay_a + extra) <= score(delay_a)


@settings(max_examples=60, deadline=None)
@given(st.integers(1, 12), st.integers(0, 120))
def test_score_is_bounded(count, lateness):
    events = []
    for i in range(count):
        opened = 40 * (count - i) + 40
        events += [
            charge(f"c{i}", opened),
            repay(f"p{i}", max(0, opened - 30 - lateness), 100_000),
        ]
    result = payment_behavior_indicator(events, as_of=AS_OF)
    assert result["score"] is None or 0 <= result["score"] <= 100


# ---- warning -------------------------------------------------------------


def test_warning_is_rare_quiet_and_never_blocking():
    good = payment_behavior_indicator(history(), as_of=AS_OF)
    assert credit_warning(good, 50_000) is None
    risky = payment_behavior_indicator(
        history() + [charge("stuck", 120, 1_000_000, due_in=0)], as_of=AS_OF
    )
    warning = credit_warning(risky, 50_000)
    assert (
        warning and warning["blocking"] is False and "\n" not in warning["message_en"]
    )
    assert credit_warning(risky, 50_000, trusted=True) is None


def test_warning_when_sale_exceeds_suggested_limit():
    good = payment_behavior_indicator(history(), as_of=AS_OF)
    over = good["suggested_limit_paise"] + 10_000
    assert credit_warning(good, over)["code"] == "ABOVE_SUGGESTED_LIMIT"


def test_stuck_balance_is_reported_even_without_enough_history():
    events = [charge("stuck", 150, 1_000_000, due_in=0)]
    result = payment_behavior_indicator(events, as_of=AS_OF)
    assert result["status"] == "INSUFFICIENT_DATA" and result["score"] is None
    assert result["band"] == "HIGH" and result["limit_action"] == "HOLD"
    assert result["reasons"][0]["code"] == "OVERDUE_OVER_90"
