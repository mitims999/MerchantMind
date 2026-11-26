"""Read-only customer insights. Every query is scoped to one merchant; no calculation lives here.

The rules are in merchantmind_analytics.insights (pure functions). This module only loads a
merchant's rows, calls them and shapes the answer.
"""

from collections import defaultdict
from datetime import UTC, datetime, timedelta
from statistics import median
from zoneinfo import ZoneInfo

from merchantmind_analytics.insights import (
    credit_warning,
    payment_behavior_indicator,
    segment_customers,
)
from merchantmind_analytics.insights.common import RULE_VERSION, Purchase
from merchantmind_analytics.insights.payment_behavior import CreditEvent as LedgerEvent
from sqlalchemy import Date, cast, func, literal_column, select

from app.core.errors import ApiError
from app.db.commerce import (
    CreditAccount,
    CreditAcknowledgement,
    CreditEvent,
    Customer,
    MarketingConsent,
    Sale,
)
from app.db.models import Merchant
from app.services.business import owned

LOOKBACK_DAYS = 400
CHANNELS = ("EMAIL", "SMS", "WHATSAPP")
PAYMENT_FACT_KEYS = (
    "charges closed_charges on_time_closed avg_days_late outstanding_paise overdue_paise "
    "max_days_overdue disputed_charges tenure_days rolled_past_30_days"
).split()
CHURN_KEYS = (
    "state confidence reason_code visits usual_gap_days days_away label_en label_hi "
    "message_en message_hi"
).split()
BAND_ORDER = {"HIGH": 0, "MEDIUM": 1, "LOW": 2, "INSUFFICIENT_DATA": 3}


def merchant_timezone(db, merchant_id):
    merchant = db.get(Merchant, merchant_id)
    if merchant is None:
        raise ApiError(404, "NOT_FOUND", "Record not found")
    return merchant.timezone


def purchases_statement(merchant_id, timezone, as_of):
    """One row per customer per local day: the day's visit and its total spend."""
    day = cast(func.timezone(timezone, Sale.created_at), Date).label("day")
    return (
        select(Sale.customer_id, day, func.sum(Sale.total_paise))
        .where(
            Sale.merchant_id == merchant_id,
            Sale.status == "RECORDED",
            Sale.customer_id.is_not(None),
            Sale.created_at >= as_of - timedelta(days=LOOKBACK_DAYS),
            Sale.created_at <= as_of,
        )
        .group_by(Sale.customer_id, literal_column("day"))
    )


def load_purchases(db, merchant_id, timezone, as_of):
    zone = ZoneInfo(timezone)
    rows = db.execute(purchases_statement(merchant_id, timezone, as_of)).all()
    return [
        Purchase(str(customer), datetime(d.year, d.month, d.day, 12, tzinfo=zone), int(total))
        for customer, d, total in rows
    ]


def _resolve_as_of(as_of):
    return as_of or datetime.now(UTC)


def _consent_map(db, merchant_id, customer_ids):
    """Latest consent per customer and channel (a missing row means NONE)."""
    latest = (
        select(
            MarketingConsent.customer_id,
            MarketingConsent.channel,
            MarketingConsent.status,
            func.row_number()
            .over(
                partition_by=(MarketingConsent.customer_id, MarketingConsent.channel),
                order_by=(MarketingConsent.created_at.desc(), MarketingConsent.id.desc()),
            )
            .label("rank"),
        )
        .where(
            MarketingConsent.merchant_id == merchant_id,
            MarketingConsent.customer_id.in_(customer_ids),
        )
        .subquery()
    )
    query = select(latest.c.customer_id, latest.c.channel, latest.c.status).where(
        latest.c.rank == 1
    )
    result = defaultdict(dict)
    for customer_id, channel, status in db.execute(query).all():
        result[customer_id][channel] = status
    return result


def _consent_view(customer, recorded):
    states = {channel: recorded.get(channel, "NONE") for channel in CHANNELS}
    # Customers who opted in before per-channel records existed keep their email choice.
    if "EMAIL" not in recorded and customer.marketing_opt_in and customer.consent_at:
        states["EMAIL"] = "GRANTED"
    return {channel.lower(): state for channel, state in states.items()}


def _profile(customer, row, consent):
    return {
        "customer_id": str(customer.id),
        "name": customer.name,
        "segment": row["segment"],
        "visits": row["visits"],
        "last_visit": row["last_visit"],
        "days_since_last": row["days_since_last"],
        "window_visits": row["window_visits"],
        "window_spend_paise": row["window_spend_paise"],
        "churn": {key: row["churn"][key] for key in CHURN_KEYS},
        "can_message_email": bool(customer.email) and consent["email"] == "GRANTED",
    }


def _segmentation(db, merchant_id, as_of, window_days):
    timezone = merchant_timezone(db, merchant_id)
    customers = {
        str(row.id): row
        for row in db.scalars(select(Customer).where(Customer.merchant_id == merchant_id))
    }
    result = segment_customers(
        load_purchases(db, merchant_id, timezone, as_of),
        list(customers),
        as_of=as_of,
        timezone=timezone,
        window_days=window_days,
    )
    return result, customers, timezone


def segment_summary(db, merchant_id, as_of=None, window_days=90):
    result, _, _ = _segmentation(db, merchant_id, _resolve_as_of(as_of), window_days)
    return {
        "model_version": RULE_VERSION,
        "as_of": result["as_of"],
        "window_days": result["window_days"],
        "provisional": result["provisional"],
        "active_buyers": result["active_buyers"],
        "merchant_typical_gap_days": result["merchant_typical_gap_days"],
        "slowdown": result["slowdown"],
        "counts": result["counts"],
        "limitations": result["limitations"],
    }


def segment_customer_page(db, merchant_id, segment, limit, offset, as_of=None, window_days=90):
    result, customers, _ = _segmentation(db, merchant_id, _resolve_as_of(as_of), window_days)
    chosen = [
        (customer_id, row)
        for customer_id, row in result["customers"].items()
        if row["segment"] == segment
    ]
    # Longest silence first: the people most worth a call or message lead the list.
    chosen.sort(key=lambda item: (-(item[1]["days_since_last"] or 0), item[0]))
    window = chosen[offset : offset + limit]
    consents = _consent_map(db, merchant_id, [customers[cid].id for cid, _ in window])
    items = []
    for customer_id, row in window:
        customer = customers[customer_id]
        consent = _consent_view(customer, consents.get(customer.id, {}))
        items.append(_profile(customer, row, consent))
    return {"items": items, "total": len(chosen), "limit": limit, "offset": offset}


def _ledger_events(db, merchant_id, account_ids):
    rows = db.scalars(
        select(CreditEvent)
        .where(CreditEvent.merchant_id == merchant_id, CreditEvent.account_id.in_(account_ids))
        .order_by(CreditEvent.created_at, CreditEvent.id)
    ).all()
    grouped = defaultdict(list)
    for row in rows:
        grouped[row.account_id].append(
            LedgerEvent(
                str(row.id),
                row.kind,
                row.delta_paise,
                row.created_at,
                due_date=row.due_date,
                reverses_id=str(row.reverses_id) if row.reverses_id else None,
            )
        )
    return grouped


def _disputed_charges(db, merchant_id, customer_ids):
    return {
        str(event_id)
        for (event_id,) in db.execute(
            select(CreditAcknowledgement.event_id).where(
                CreditAcknowledgement.merchant_id == merchant_id,
                CreditAcknowledgement.customer_id.in_(customer_ids),
                CreditAcknowledgement.decision == "DISPUTED",
            )
        )
    }


def _monthly_spend_paise(purchases, customer_id, as_of, timezone):
    """Median of twelve 30-day buckets of this customer's spend, quiet months counted as zero."""
    today = as_of.astimezone(ZoneInfo(timezone)).date()
    months = [0] * 12
    for purchase in purchases:
        if purchase.customer_id != customer_id:
            continue
        age = (today - purchase.at.date()).days
        if 0 <= age < 360:
            months[age // 30] += purchase.amount_paise
    return int(median(months))


def _indicator_view(raw):
    return {
        "model_version": raw["rule_version"],
        "as_of": raw["as_of"],
        "status": raw["status"],
        "band": raw["band"],
        "band_label_en": raw["band_label_en"],
        "band_label_hi": raw["band_label_hi"],
        "score": raw["score"],
        "reasons": raw["reasons"],
        "suggested_limit_paise": raw["suggested_limit_paise"],
        "limit_action": raw["limit_action"],
        "facts": {key: raw["facts"][key] for key in PAYMENT_FACT_KEYS},
        "disclaimer_en": raw["disclaimer_en"],
        "disclaimer_hi": raw["disclaimer_hi"],
    }


def _indicators(db, merchant_id, customer_ids, as_of, timezone):
    """Indicator per customer who has a credit account (others have no credit history)."""
    accounts = {
        row.id: row.customer_id
        for row in db.scalars(
            select(CreditAccount).where(
                CreditAccount.merchant_id == merchant_id,
                CreditAccount.customer_id.in_(customer_ids),
            )
        )
    }
    if not accounts:
        return {}
    events = _ledger_events(db, merchant_id, list(accounts))
    disputed = _disputed_charges(db, merchant_id, list(accounts.values()))
    purchases = load_purchases(db, merchant_id, timezone, as_of)
    return {
        customer_id: payment_behavior_indicator(
            events.get(account_id, []),
            as_of=as_of,
            disputed_charge_ids=disputed,
            median_monthly_spend_paise=_monthly_spend_paise(
                purchases, str(customer_id), as_of, timezone
            ),
            timezone=timezone,
        )
        for account_id, customer_id in accounts.items()
    }


def credit_risk_page(db, merchant_id, limit, offset, as_of=None, band=None):
    as_of = _resolve_as_of(as_of)
    timezone = merchant_timezone(db, merchant_id)
    names = dict(
        db.execute(select(Customer.id, Customer.name).where(Customer.merchant_id == merchant_id))
    )
    indicators = _indicators(db, merchant_id, list(names), as_of, timezone)
    rows = [
        (customer_id, raw)
        for customer_id, raw in indicators.items()
        if band is None or raw["band"] == band
    ]
    # Worst band first, then the largest overdue amount.
    rows.sort(key=lambda r: (BAND_ORDER[r[1]["band"]], -r[1]["facts"]["overdue_paise"], str(r[0])))
    items = [
        {
            "customer_id": str(customer_id),
            "name": names[customer_id],
            "indicator": _indicator_view(raw),
        }
        for customer_id, raw in rows[offset : offset + limit]
    ]
    return {"items": items, "total": len(rows), "limit": limit, "offset": offset}


def customer_insight(
    db, merchant_id, customer_id, as_of=None, requested_credit_paise=None, trusted=False
):
    as_of = _resolve_as_of(as_of)
    customer = owned(db, Customer, merchant_id, customer_id)
    result, _, timezone = _segmentation(db, merchant_id, as_of, 90)
    row = result["customers"][str(customer.id)]
    recorded = _consent_map(db, merchant_id, [customer.id]).get(customer.id, {})
    consent = _consent_view(customer, recorded)
    raw = _indicators(db, merchant_id, [customer.id], as_of, timezone).get(customer.id)
    warning = None
    if raw is not None:
        # Without an amount (the basket is priced on the server) the check still reports a
        # high-risk band, old overdue money, or a balance already over the suggested limit.
        warning = credit_warning(raw, requested_credit_paise or 1, trusted=trusted)
    return {
        "customer_id": str(customer.id),
        "name": customer.name,
        "profile": _profile(customer, row, consent),
        "payment": _indicator_view(raw) if raw is not None else None,
        "consent": consent,
        "warning": warning,
    }
