"""Authentication, RBAC, and Admin verification tests."""

from datetime import timedelta
from flask_jwt_extended import create_access_token
from tests.conftest import login_headers


def test_register_and_duplicate_email(client, seed_data):
    payload = {
        "dealership_name": "Gamma Scooters",
        "owner_name": "Suresh",
        "email": "gamma@dealers.test",
        "phone": "9876543210",
        "password": "StrongPassword123!",
        "address": "44 Brigade Road",
        "city": "Bengaluru",
        "state": "Karnataka",
        "postal_code": "560001",
    }
    r1 = client.post("/api/v1/auth/register", json=payload)
    assert r1.status_code == 201
    dealer = r1.get_json()["dealer"]
    assert dealer["dealer_id"].startswith("DLR-")
    assert dealer["role"] == "PENDING_DEALER"
    assert "password_hash" not in dealer

    r2 = client.post("/api/v1/auth/register", json=payload)
    assert r2.status_code == 409


def test_login_invalid_credentials(client, seed_data):
    r = client.post("/api/v1/auth/login", json={"dealer_id": "DLR-ALPHA1", "password": "WrongPassword"})
    assert r.status_code == 401


def test_jwt_expiration(app, client, seed_data):
    with app.app_context():
        expired = create_access_token(
            identity=str(seed_data["dealer_a"].id),
            expires_delta=timedelta(seconds=-10),
        )
    r = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401
    assert r.get_json()["error"]["code"] == "TOKEN_EXPIRED"


def test_refresh_rotation_and_logout_revocation(client, seed_data):
    login = client.post("/api/v1/auth/login", json={"dealer_id": "DLR-ALPHA1", "password": "DealerPass123!"})
    ref1 = login.get_json()["refresh_token"]

    rot = client.post("/api/v1/auth/refresh", json={"refresh_token": ref1})
    assert rot.status_code == 200
    ref2 = rot.get_json()["refresh_token"]

    # Old refresh token cannot be reused
    reuse = client.post("/api/v1/auth/refresh", json={"refresh_token": ref1})
    assert reuse.status_code == 401

    # Logout revokes current refresh token
    out = client.post("/api/v1/auth/logout", json={"refresh_token": ref2})
    assert out.status_code == 200
    after = client.post("/api/v1/auth/refresh", json={"refresh_token": ref2})
    assert after.status_code == 401


def test_pending_dealer_blocked_and_admin_verifies_and_suspends(client, seed_data):
    pend_hdr = login_headers(client, "DLR-PEND03")
    blocked = client.get("/api/v1/dealers", headers=pend_hdr)
    assert blocked.status_code == 403

    admin_hdr = login_headers(client, "ADM-000001", "AdminPass123!")
    pend_list = client.get("/api/v1/admin/dealers/pending", headers=admin_hdr)
    assert pend_list.status_code == 200
    assert any(d["dealer_id"] == "DLR-PEND03" for d in pend_list.get_json()["dealers"])

    ver = client.post(
        f"/api/v1/admin/dealers/{seed_data['pending'].id}/verify",
        json={"decision": "VERIFIED"},
        headers=admin_hdr,
    )
    assert ver.status_code == 200
    assert ver.get_json()["dealer"]["role"] == "VERIFIED_DEALER"

    allowed = client.get("/api/v1/dealers", headers=pend_hdr)
    assert allowed.status_code == 200

    susp = client.post(
        f"/api/v1/admin/dealers/{seed_data['pending'].id}/suspend",
        json={"account_status": "SUSPENDED", "reason": "Audit check"},
        headers=admin_hdr,
    )
    assert susp.status_code == 200
    assert client.get("/api/v1/dealers", headers=pend_hdr).status_code == 403


def test_cors_preflight_allows_vercel_origin(client):
    for origin in (
        "https://two-wheeler-dealer-network.vercel.app",
        "https://two-wheeler-dealer-network-bnjavmfl7.vercel.app",
    ):
        r = client.options(
            "/api/v1/auth/login",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type, Authorization",
            },
        )
        assert r.status_code in (200, 204)
        assert r.headers.get("Access-Control-Allow-Origin") == origin
        assert r.headers.get("Access-Control-Allow-Credentials") == "true"
