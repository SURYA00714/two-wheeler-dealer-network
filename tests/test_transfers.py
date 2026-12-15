"""Inter-dealer transfer workflow, ownership change, idempotency, and audit tests."""

from app.extensions import db
from app.models.audit_log import AuditLog
from app.models.inventory_history import InventoryHistory
from tests.conftest import login_headers


def _setup_bike(client, hdr, model_id, suffix="001"):
    r = client.post(
        "/api/v1/bikes",
        json={
            "model_id": model_id,
            "variant": "Chrome Red",
            "colour": "Red",
            "manufacturing_year": 2024,
            "chassis_number": f"CHS-TR-{suffix}",
            "engine_number": f"ENG-TR-{suffix}",
            "listing_price": "205000.00",
        },
        headers=hdr,
    )
    assert r.status_code == 201
    return r.get_json()["bike"]["id"]


def test_full_transfer_lifecycle_and_ownership_change(app, client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")
    bike_id = _setup_bike(client, hdr_a, seed_data["model"].id, "101")

    # Self-transfer blocked
    assert (
        client.post(
            "/api/v1/transfers",
            json={"bike_id": bike_id, "proposed_price": "200000.00"},
            headers=hdr_a,
        ).status_code
        == 422
    )

    # Dealer B requests transfer with idempotency key
    idem_headers = {**hdr_b, "X-Idempotency-Key": "req-101"}
    t1 = client.post(
        "/api/v1/transfers",
        json={"bike_id": bike_id, "proposed_price": "200000.00", "request_notes": "Urgent"},
        headers=idem_headers,
    )
    assert t1.status_code == 201
    tr_id = t1.get_json()["transfer"]["id"]

    # Retry with same X-Idempotency-Key replays response
    t1_retry = client.post(
        "/api/v1/transfers",
        json={"bike_id": bike_id, "proposed_price": "200000.00"},
        headers=idem_headers,
    )
    assert t1_retry.status_code == 201
    assert t1_retry.get_json()["transfer"]["id"] == tr_id

    # Duplicate active transfer without idempotency key is blocked (409)
    t_dup = client.post(
        "/api/v1/transfers",
        json={"bike_id": bike_id, "proposed_price": "201000.00"},
        headers=hdr_b,
    )
    assert t_dup.status_code == 409

    # Destination dealer cannot approve
    assert client.post(f"/api/v1/transfers/{tr_id}/approve", headers=hdr_b).status_code == 403

    # Source dealer approves -> bike becomes RESERVED
    app_r = client.post(f"/api/v1/transfers/{tr_id}/approve", json={"notes": "Approved"}, headers=hdr_a)
    assert app_r.status_code == 200
    assert app_r.get_json()["transfer"]["status"] == "APPROVED"
    assert client.get(f"/api/v1/bikes/{bike_id}", headers=hdr_a).get_json()["bike"]["availability_status"] == "RESERVED"

    # Source dealer dispatches -> IN_TRANSIT
    disp_r = client.post(f"/api/v1/transfers/{tr_id}/dispatch", json={"notes": "Truck #42"}, headers=hdr_a)
    assert disp_r.status_code == 200
    assert disp_r.get_json()["transfer"]["status"] == "IN_TRANSIT"

    # Source dealer cannot confirm receipt
    assert client.post(f"/api/v1/transfers/{tr_id}/receive", headers=hdr_a).status_code == 403

    # Destination dealer confirms receipt -> COMPLETED & ownership changes to Dealer B
    rec_r = client.post(f"/api/v1/transfers/{tr_id}/receive", json={"notes": "Received intact"}, headers=hdr_b)
    assert rec_r.status_code == 200
    data = rec_r.get_json()["transfer"]
    assert data["status"] == "COMPLETED"
    assert len(data["history"]) == 4

    bike_after = client.get(f"/api/v1/bikes/{bike_id}", headers=hdr_b).get_json()["bike"]
    assert bike_after["dealer_id"] == seed_data["dealer_b"].id
    assert bike_after["availability_status"] == "AVAILABLE"
    # Dealer B now owns it and sees unmasked serial
    assert bike_after["chassis_number"] == "CHS-TR-101"

    with app.app_context():
        assert db.session.query(InventoryHistory).filter_by(bike_id=bike_id).count() == 4
        assert db.session.query(AuditLog).filter_by(entity_id=tr_id, entity_type="TransferRequest").count() == 4


def test_cancel_releases_reservation_and_dispute_halts_completion(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")
    bike_id = _setup_bike(client, hdr_a, seed_data["model"].id, "202")

    tr_id = client.post(
        "/api/v1/transfers",
        json={"bike_id": bike_id, "proposed_price": "199000.00"},
        headers=hdr_b,
    ).get_json()["transfer"]["id"]

    client.post(f"/api/v1/transfers/{tr_id}/approve", headers=hdr_a)
    cancel_r = client.post(f"/api/v1/transfers/{tr_id}/cancel", json={"notes": "Buyer backed out"}, headers=hdr_b)
    assert cancel_r.status_code == 200
    assert cancel_r.get_json()["transfer"]["status"] == "CANCELLED"
    assert client.get(f"/api/v1/bikes/{bike_id}", headers=hdr_a).get_json()["bike"]["availability_status"] == "AVAILABLE"

    # New transfer -> approve -> dispatch -> dispute
    tr2_id = client.post(
        "/api/v1/transfers",
        json={"bike_id": bike_id, "proposed_price": "199000.00"},
        headers=hdr_b,
    ).get_json()["transfer"]["id"]
    client.post(f"/api/v1/transfers/{tr2_id}/approve", headers=hdr_a)
    client.post(f"/api/v1/transfers/{tr2_id}/dispatch", headers=hdr_a)
    disp_r = client.post(f"/api/v1/transfers/{tr2_id}/dispute", json={"notes": "Dent on tank"}, headers=hdr_b)
    assert disp_r.status_code == 200
    assert disp_r.get_json()["transfer"]["status"] == "DISPUTED"

    # Disputed transfer cannot silently complete
    assert client.post(f"/api/v1/transfers/{tr2_id}/receive", headers=hdr_b).status_code == 409

    # Non-admin cannot resolve dispute
    assert (
        client.post(
            f"/api/v1/admin/transfers/{tr2_id}/resolve",
            json={"resolution": "REVERT"},
            headers=hdr_b,
        ).status_code
        == 403
    )

    # Super Admin resolves dispute by reverting to source dealer
    admin_hdr = login_headers(client, "ADM-000001", "AdminPass123!")
    res_r = client.post(
        f"/api/v1/admin/transfers/{tr2_id}/resolve",
        json={"resolution": "REVERT", "notes": "Returned to source"},
        headers=admin_hdr,
    )
    assert res_r.status_code == 200
    assert res_r.get_json()["transfer"]["status"] == "CANCELLED"
    assert client.get(f"/api/v1/bikes/{bike_id}", headers=hdr_a).get_json()["bike"]["availability_status"] == "AVAILABLE"

    # Admin can view audit logs and all dealers
    assert client.get("/api/v1/admin/audit-logs", headers=admin_hdr).status_code == 200
    assert client.get("/api/v1/admin/dealers", headers=admin_hdr).status_code == 200
