"""Pytest fixtures for isolated backend testing."""

import pytest
from werkzeug.security import generate_password_hash
from app import create_app
from app.extensions import db
from app.models.bike_model import BikeModel
from app.models.dealer import Dealer
from config import TestingConfig


@pytest.fixture()
def app():
    application = create_app(TestingConfig)
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def seed_data(app):
    admin = Dealer(
        dealer_id="ADM-000001",
        dealership_name="Network HQ",
        owner_name="Super Admin",
        email="admin@network.test",
        phone="9000000001",
        password_hash=generate_password_hash("AdminPass123!"),
        address="1 HQ Road",
        city="Bengaluru",
        state="Karnataka",
        postal_code="560001",
        role="SUPER_ADMIN",
        verification_status="VERIFIED",
        account_status="ACTIVE",
    )
    dealer_a = Dealer(
        dealer_id="DLR-ALPHA1",
        dealership_name="Alpha Two Wheelers",
        owner_name="Arjun",
        email="alpha@dealers.test",
        phone="9000000002",
        password_hash=generate_password_hash("DealerPass123!"),
        address="10 MG Road",
        city="Chennai",
        state="Tamil Nadu",
        postal_code="600001",
        role="VERIFIED_DEALER",
        verification_status="VERIFIED",
        account_status="ACTIVE",
    )
    dealer_b = Dealer(
        dealer_id="DLR-BETA02",
        dealership_name="Beta Motors",
        owner_name="Vikram",
        email="beta@dealers.test",
        phone="9000000003",
        password_hash=generate_password_hash("DealerPass123!"),
        address="22 Anna Salai",
        city="Coimbatore",
        state="Tamil Nadu",
        postal_code="641001",
        role="VERIFIED_DEALER",
        verification_status="VERIFIED",
        account_status="ACTIVE",
    )
    pending = Dealer(
        dealer_id="DLR-PEND03",
        dealership_name="Pending Bikes",
        owner_name="Kiran",
        email="pending@dealers.test",
        phone="9000000004",
        password_hash=generate_password_hash("DealerPass123!"),
        address="5 Main St",
        city="Madurai",
        state="Tamil Nadu",
        postal_code="625001",
        role="PENDING_DEALER",
        verification_status="PENDING",
        account_status="ACTIVE",
    )
    model = BikeModel(
        manufacturer="Royal Enfield",
        model_name="Classic 350",
        category="MOTORCYCLE",
        engine_capacity=349,
        specifications={"abs": "Dual-Channel", "gears": 5},
    )
    db.session.add_all([admin, dealer_a, dealer_b, pending, model])
    db.session.commit()
    return {
        "admin": admin,
        "dealer_a": dealer_a,
        "dealer_b": dealer_b,
        "pending": pending,
        "model": model,
    }


def login_headers(client, dealer_id: str, password: str = "DealerPass123!") -> dict:
    resp = client.post("/api/v1/auth/login", json={"dealer_id": dealer_id, "password": password})
    assert resp.status_code == 200
    token = resp.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
