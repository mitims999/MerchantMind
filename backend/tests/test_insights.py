"""Customer insights API. Needs TEST_DATABASE_URL (skipped otherwise), like the other API tests."""

from datetime import UTC, datetime, timedelta

from conftest import add_actor
from fastapi.testclient import TestClient
from merchantmind_analytics.synthetic import generate_ledger
from sqlalchemy.orm import Session

from app.core.security import CSRF_COOKIE, SESSION_COOKIE
from app.db.commerce import (
    CreditAccount,
    CreditAcknowledgement,
    CreditEvent,
    Customer,
    MarketingConsent,
    Sale,
)

NOW = datetime.now(UTC)


def add_customer(db, actor, name, email=None):
    row = Customer(merchant_id=actor.merchant_id, name=name, email=email)
    db.add(row)
    db.flush()
    return row


def add_sale(db, actor, customer, days_ago, total=50_000):
    db.add(
        Sale(
            merchant_id=actor.merchant_id,
            customer_id=customer.id,
            payment_method="CASH",
            subtotal_paise=total,
            discount_paise=0,
            total_paise=total,
            created_at=NOW - timedelta(days=days_ago, hours=1),
        )
    )


def seed_shop(database, actor):
    with Session(database) as db:
        regular = add_customer(db, actor, "Regular", "regular@example.com")
        lapsed = add_customer(db, actor, "Lapsed", "lapsed@example.com")
        stranger = add_customer(db, actor, "Never bought")
        for days_ago in range(1, 120, 7):
            add_sale(db, actor, regular, days_ago)
        for days_ago in range(150, 300, 7):
            add_sale(db, actor, lapsed, days_ago)
        db.commit()
        return regular.id, lapsed.id, stranger.id


def test_segment_summary_and_lists(client_bundle, database):
    client, actor, _ = client_bundle
    regular, lapsed, stranger = seed_shop(database, actor)
    summary = client.get("/api/v1/insights/segments").json()
    assert summary["model_version"].startswith("insights-")
    assert summary["provisional"] is True
    assert sum(summary["counts"].values()) == 3
    assert summary["counts"]["LAPSED"] == 1
    assert summary["counts"]["NO_PURCHASES"] == 1
    assert summary["counts"]["AT_RISK"] == 0
    assert summary["limitations"]

    lapsed_page = client.get("/api/v1/insights/segments/LAPSED").json()
    assert lapsed_page["total"] == 1
    item = lapsed_page["items"][0]
    assert item["customer_id"] == str(lapsed)
    assert item["churn"]["state"] == "LIKELY_LOST"
    assert "days" in item["churn"]["message_en"]
    assert item["can_message_email"] is False  # no recorded consent

    none_page = client.get("/api/v1/insights/segments/NO_PURCHASES").json()
    assert [row["customer_id"] for row in none_page["items"]] == [str(stranger)]

    loyal = client.get("/api/v1/insights/segments/CHAMPION").json()["items"]
    loyal += client.get("/api/v1/insights/segments/LOYAL").json()["items"]
    assert [row["customer_id"] for row in loyal] == [str(regular)]


def test_as_of_looks_back_in_time(client_bundle, database):
    client, actor, _ = client_bundle
    seed_shop(database, actor)
    past = (NOW - timedelta(days=200)).isoformat()
    summary = client.get("/api/v1/insights/segments", params={"as_of": past}).json()
    # 200 days ago the "lapsed" customer was still buying every week.
    assert summary["counts"]["LAPSED"] == 0
    naive = client.get("/api/v1/insights/segments", params={"as_of": "2026-01-01T00:00:00"})
    assert naive.status_code == 422  # timestamps must carry a timezone


def test_pagination_and_validation(client_bundle, database):
    client, actor, _ = client_bundle
    seed_shop(database, actor)
    assert client.get("/api/v1/insights/segments/NOPE").status_code == 422
    assert client.get("/api/v1/insights/segments/LAPSED", params={"limit": 101}).status_code == 422
    assert client.get("/api/v1/insights/segments", params={"window_days": 3}).status_code == 422
    page = client.get("/api/v1/insights/segments/LAPSED", params={"limit": 1, "offset": 1}).json()
    assert page["items"] == [] and page["total"] == 1


def test_consent_controls_can_message(client_bundle, database):
    client, actor, _ = client_bundle
    _, lapsed, _ = seed_shop(database, actor)
    with Session(database) as db:
        db.add(
            MarketingConsent(
                merchant_id=actor.merchant_id,
                customer_id=lapsed,
                channel="EMAIL",
                status="GRANTED",
                notice_version="marketing-1",
                source="CUSTOMER_LINK",
            )
        )
        db.commit()
    item = client.get("/api/v1/insights/segments/LAPSED").json()["items"][0]
    assert item["can_message_email"] is True
    detail = client.get(f"/api/v1/insights/customers/{lapsed}").json()
    assert detail["consent"] == {"email": "GRANTED", "sms": "NONE", "whatsapp": "NONE"}
    # Revoking appends a record and removes the permission.
    assert client.post(f"/api/v1/customers/{lapsed}/marketing-revoke").status_code == 200
    item = client.get("/api/v1/insights/segments/LAPSED").json()["items"][0]
    assert item["can_message_email"] is False
    with Session(database) as db:
        rows = db.query(MarketingConsent).filter_by(customer_id=lapsed).count()
    assert rows == 2


def test_email_change_revokes_recorded_consent(client_bundle, database):
    client, actor, _ = client_bundle
    _, lapsed, _ = seed_shop(database, actor)
    with Session(database) as db:
        person = db.get(Customer, lapsed)
        person.marketing_opt_in, person.consent_at = True, NOW
        db.add(
            MarketingConsent(
                merchant_id=actor.merchant_id,
                customer_id=lapsed,
                channel="EMAIL",
                status="GRANTED",
                notice_version="marketing-1",
                source="CUSTOMER_LINK",
            )
        )
        db.commit()
    assert client.get("/api/v1/insights/segments/LAPSED").json()["items"][0]["can_message_email"]
    changed = client.post(
        f"/api/v1/customers/{lapsed}", json=dict(name="Lapsed", email="new-address@example.com")
    )
    assert changed.status_code == 200 and changed.json()["marketing_opt_in"] is False
    # Consent given for the old address must not carry over to the new one.
    item = client.get("/api/v1/insights/segments/LAPSED").json()["items"][0]
    assert item["can_message_email"] is False
    detail = client.get(f"/api/v1/insights/customers/{lapsed}").json()
    assert detail["consent"]["email"] == "REVOKED"
    with Session(database) as db:
        sources = [
            row.source
            for row in db.query(MarketingConsent)
            .filter_by(customer_id=lapsed)
            .order_by(MarketingConsent.created_at)
        ]
    assert sources == ["CUSTOMER_LINK", "CONTACT_CHANGE"]


def credit_customer(database, actor, kind):
    events, disputed = generate_ledger(7, kind, NOW)
    with Session(database) as db:
        person = add_customer(db, actor, kind.title())
        account = CreditAccount(merchant_id=actor.merchant_id, customer_id=person.id)
        db.add(account)
        db.flush()
        ids = {}
        for event in events:
            row = CreditEvent(
                merchant_id=actor.merchant_id,
                account_id=account.id,
                kind=event.kind,
                delta_paise=event.delta_paise,
                due_date=event.due_date,
                actor_id=actor.session_id,
                created_at=event.at,
            )
            db.add(row)
            db.flush()
            ids[event.event_id] = row.id
        for charge_id in disputed:
            db.add(
                CreditAcknowledgement(
                    merchant_id=actor.merchant_id,
                    event_id=ids[charge_id],
                    customer_id=person.id,
                    decision="DISPUTED",
                )
            )
        db.commit()
        return person.id


def test_credit_risk_orders_worst_first(client_bundle, database):
    client, actor, _ = client_bundle
    good = credit_customer(database, actor, "GOOD")
    bad = credit_customer(database, actor, "DEFAULTER")
    page = client.get("/api/v1/insights/credit-risk").json()
    assert page["total"] == 2
    assert page["items"][0]["customer_id"] == str(bad)
    assert page["items"][0]["indicator"]["band"] == "HIGH"
    assert page["items"][1]["customer_id"] == str(good)
    assert page["items"][1]["indicator"]["band"] == "LOW"
    assert page["items"][1]["indicator"]["disclaimer_en"]
    only_high = client.get("/api/v1/insights/credit-risk", params={"band": "HIGH"}).json()
    assert only_high["total"] == 1


def test_credit_warning_is_advisory_and_overridable(client_bundle, database):
    client, actor, _ = client_bundle
    bad = credit_customer(database, actor, "DEFAULTER")
    url = f"/api/v1/insights/customers/{bad}"
    warned = client.get(url, params={"credit_amount_paise": 50_000}).json()
    assert warned["warning"]["blocking"] is False
    trusted = client.get(url, params={"credit_amount_paise": 50_000, "trusted": True}).json()
    assert trusted["warning"] is None
    # Without an amount the check still flags a high-risk band; a reliable payer is not warned.
    assert client.get(url).json()["warning"]["code"] == "HIGH_RISK_BAND"
    good = credit_customer(database, actor, "GOOD")
    assert client.get(f"/api/v1/insights/customers/{good}").json()["warning"] is None


def test_other_merchants_cannot_see_these_customers(client_bundle, database):
    client, actor, app = client_bundle
    regular, _, _ = seed_shop(database, actor)
    other_actor, token, csrf = add_actor(database, "Other shop")
    with TestClient(app, raise_server_exceptions=False) as other:
        other.cookies.set(SESSION_COOKIE, token)
        other.cookies.set(CSRF_COOKIE, csrf)
        assert other.get(f"/api/v1/insights/customers/{regular}").status_code == 404
        summary = other.get("/api/v1/insights/segments").json()
        assert sum(summary["counts"].values()) == 0
        assert other.get("/api/v1/insights/segments/LAPSED").json()["total"] == 0
        assert other.get("/api/v1/insights/credit-risk").json()["total"] == 0
    assert other_actor.merchant_id != actor.merchant_id


def test_requires_login(client_bundle):
    client, _, app = client_bundle
    with TestClient(app, raise_server_exceptions=False) as anonymous:
        assert anonymous.get("/api/v1/insights/segments").status_code == 401
        assert anonymous.get("/api/v1/insights/credit-risk").status_code == 401
