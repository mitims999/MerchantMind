from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import AwareDatetime

from app.routers.api import CurrentActor, Db, Limit, Offset
from app.schemas.api import Page
from app.schemas.insights import (
    Band,
    CreditRiskRow,
    CustomerInsight,
    InsightCustomer,
    Segment,
    SegmentSummary,
)
from app.services import insights

router = APIRouter(prefix="/insights", tags=["customer insights"])

AsOf = Annotated[
    AwareDatetime | None,
    Query(description="Evaluate as of this moment (default: now). Useful for checking history."),
]
Window = Annotated[int, Query(ge=7, le=365)]


@router.get("/segments", response_model=SegmentSummary)
def segment_summary(actor: CurrentActor, db: Db, as_of: AsOf = None, window_days: Window = 90):
    return insights.segment_summary(db, actor.merchant_id, as_of, window_days)


@router.get("/segments/{segment}", response_model=Page[InsightCustomer])
def segment_customers(
    segment: Segment,
    actor: CurrentActor,
    db: Db,
    limit: Limit = 20,
    offset: Offset = 0,
    as_of: AsOf = None,
    window_days: Window = 90,
):
    return insights.segment_customer_page(
        db, actor.merchant_id, segment, limit, offset, as_of, window_days
    )


@router.get("/credit-risk", response_model=Page[CreditRiskRow])
def credit_risk(
    actor: CurrentActor,
    db: Db,
    limit: Limit = 20,
    offset: Offset = 0,
    as_of: AsOf = None,
    band: Band | None = None,
):
    return insights.credit_risk_page(db, actor.merchant_id, limit, offset, as_of, band)


@router.get("/customers/{customer_id}", response_model=CustomerInsight)
def customer_insight(
    customer_id: UUID,
    actor: CurrentActor,
    db: Db,
    as_of: AsOf = None,
    credit_amount_paise: Annotated[int | None, Query(gt=0, le=1_000_000_000_000)] = None,
    trusted: bool = False,
):
    return insights.customer_insight(
        db, actor.merchant_id, customer_id, as_of, credit_amount_paise, trusted
    )
