"""Dialect-independent ORM-result regression; never connects to the application database."""

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.commerce import Customer
from app.db.models import Base, Merchant
from app.services import insights


def test_credit_report_materializes_orm_rows_and_scopes_customer_ids(monkeypatch):
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine, tables=[Merchant.__table__, Customer.__table__])
    try:
        with Session(engine) as db:
            shop, other = Merchant(name="Shop"), Merchant(name="Other")
            db.add_all([shop, other])
            db.flush()
            customer = Customer(merchant_id=shop.id, name="Own customer")
            db.add_all([customer, Customer(merchant_id=other.id, name="Other customer")])
            db.flush()
            loaded = []

            def indicators(session, merchant_id, customer_ids, as_of, timezone):
                assert session is db
                assert merchant_id == shop.id
                loaded.extend(customer_ids)
                return {}

            monkeypatch.setattr(insights, "_indicators", indicators)
            result = insights.credit_risk_page(db, shop.id, 20, 0)
            assert loaded == [customer.id]
            assert result == {"items": [], "total": 0, "limit": 20, "offset": 0}
    finally:
        engine.dispose()
