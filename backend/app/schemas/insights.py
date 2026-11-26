from datetime import date
from typing import Literal

from pydantic import Field

from .api import StrictModel

Segment = Literal["CHAMPION", "LOYAL", "NEW", "ONE_TIME", "AT_RISK", "LAPSED", "NO_PURCHASES"]
ChurnState = Literal["NORMAL", "WATCH", "LIKELY_LOST", "UNKNOWN"]
Band = Literal["LOW", "MEDIUM", "HIGH", "INSUFFICIENT_DATA"]
ConsentState = Literal["GRANTED", "REVOKED", "NONE"]


class ChurnView(StrictModel):
    state: ChurnState
    confidence: Literal["LOW", "MEDIUM", "HIGH"]
    reason_code: str
    visits: int
    usual_gap_days: int | None
    days_away: int | None
    label_en: str
    label_hi: str
    message_en: str
    message_hi: str


class SegmentSummary(StrictModel):
    model_version: str
    as_of: date
    window_days: int
    provisional: bool
    active_buyers: int
    merchant_typical_gap_days: int | None
    slowdown: bool
    counts: dict[str, int]
    limitations: list[str]


class InsightCustomer(StrictModel):
    customer_id: str
    name: str
    segment: Segment
    visits: int
    last_visit: date | None
    days_since_last: int | None
    window_visits: int
    window_spend_paise: int
    churn: ChurnView
    can_message_email: bool


class ReasonView(StrictModel):
    code: str
    points_lost: int
    message_en: str
    message_hi: str


class PaymentFacts(StrictModel):
    charges: int
    closed_charges: int
    on_time_closed: int
    avg_days_late: float
    outstanding_paise: int
    overdue_paise: int
    max_days_overdue: int
    disputed_charges: int
    tenure_days: int
    rolled_past_30_days: bool


class PaymentIndicator(StrictModel):
    model_version: str
    as_of: date
    status: Literal["SCORED", "INSUFFICIENT_DATA"]
    band: Band
    band_label_en: str
    band_label_hi: str
    score: int | None
    reasons: list[ReasonView]
    suggested_limit_paise: int | None
    limit_action: Literal["SUGGESTED", "HOLD", "STARTER_NEEDED"]
    facts: PaymentFacts
    disclaimer_en: str
    disclaimer_hi: str


class CreditWarning(StrictModel):
    code: str
    message_en: str
    message_hi: str
    blocking: Literal[False] = False


class CreditRiskRow(StrictModel):
    customer_id: str
    name: str
    indicator: PaymentIndicator


class ConsentView(StrictModel):
    email: ConsentState
    sms: ConsentState
    whatsapp: ConsentState


class CustomerInsight(StrictModel):
    customer_id: str
    name: str
    profile: InsightCustomer
    payment: PaymentIndicator | None
    consent: ConsentView
    warning: CreditWarning | None = Field(default=None)
