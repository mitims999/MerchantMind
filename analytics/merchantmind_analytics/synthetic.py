"""Seeded synthetic shops with known ground truth, for tests and demos.

Labelled simulations only: they prove code behaviour, not real shop outcomes.
"""

import random
from datetime import UTC, datetime, timedelta

from .insights.common import Purchase
from .insights.payment_behavior import CreditEvent

BUYER_KINDS = ["REGULAR", "LAPSING", "ONE_TIME", "NEW", "OCCASIONAL"]
PAYER_KINDS = ["GOOD", "LATE", "DEFAULTER", "DISPUTER"]


def _noon(day, timezone_offset_hours=0):
    return datetime(day.year, day.month, day.day, 6, 30, tzinfo=UTC) + timedelta(
        hours=timezone_offset_hours
    )


def generate_buyers(seed: int, as_of: datetime, days: int = 240, per_kind: int = 6):
    """Returns (purchases, truth) where truth maps customer id -> buyer kind."""
    rng = random.Random(seed)
    today = as_of.date()
    start = today - timedelta(days=days)
    purchases, truth = [], {}
    for kind in BUYER_KINDS:
        for index in range(per_kind):
            customer = f"{kind.lower()}-{index}"
            truth[customer] = kind
            if kind == "REGULAR":
                gap, first, last = (
                    rng.randint(5, 9),
                    start,
                    today - timedelta(days=rng.randint(0, 4)),
                )
            elif kind == "LAPSING":
                gap, first = rng.randint(5, 9), start
                last = today - timedelta(days=rng.randint(80, 140))
            elif kind == "OCCASIONAL":
                gap, first, last = (
                    rng.randint(30, 45),
                    start,
                    today - timedelta(days=rng.randint(0, 20)),
                )
            elif kind == "ONE_TIME":
                gap, first = 1, today - timedelta(days=rng.randint(60, 200))
                last = first
            else:  # NEW
                gap, first = (
                    rng.randint(3, 6),
                    today - timedelta(days=rng.randint(3, 15)),
                )
                last = today
            day = first
            while day <= last:
                purchases.append(
                    Purchase(customer, _noon(day), rng.randint(20, 80) * 1000)
                )
                day += timedelta(days=max(1, gap + rng.randint(-1, 1)))
    return purchases, truth


def generate_ledger(seed: int, kind: str, as_of: datetime, charges: int = 8):
    """A credit ledger for one payer archetype. Returns (events, disputed_charge_ids)."""
    rng = random.Random(seed)
    today = as_of.date()
    events, disputed, serial = [], set(), 0
    first = today - timedelta(days=30 * charges + 20)
    for index in range(charges):
        opened = first + timedelta(days=30 * index)
        amount = rng.randint(5, 20) * 10000
        due = opened + timedelta(days=30)
        charge_id = f"{kind}-c{index}"
        events.append(
            CreditEvent(charge_id, "CHARGE", amount, _noon(opened), due_date=due)
        )
        if kind == "GOOD":
            paid_on = due - timedelta(days=rng.randint(0, 10))
        elif kind == "LATE":
            paid_on = due + timedelta(days=rng.randint(10, 35))
        elif kind == "DISPUTER":
            paid_on = due + timedelta(days=rng.randint(0, 5))
            if index % 2 == 0:
                disputed.add(charge_id)
        else:  # DEFAULTER pays the early ones, then stops
            if index >= charges - 3:
                continue
            paid_on = due + timedelta(days=rng.randint(5, 25))
        if paid_on <= today:
            serial += 1
            events.append(
                CreditEvent(f"{kind}-p{serial}", "REPAYMENT", -amount, _noon(paid_on))
            )
    return events, disputed
