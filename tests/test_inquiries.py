"""Inter-dealer inquiry lifecycle tests."""

from tests.conftest import login_headers


def test_inquiry_lifecycle_and_permissions(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")

    bike_id = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "variant": "Halcyon Black",
            "colour": "Black",
            "manufacturing_year": 2024,
            "chassis_number": "CHS-INQ-001",
            "engine_number": "ENG-INQ-001",
            "listing_price": "192000.00",
        },
        headers=hdr_a,
    ).get_json()["bike"]["id"]

    # Cannot inquire on own vehicle
    own = client.post("/api/v1/inquiries", json={"bike_id": bike_id, "message": "Self?"}, headers=hdr_a)
    assert own.status_code == 422

    # Dealer B creates inquiry
    inq = client.post(
        "/api/v1/inquiries",
        json={"bike_id": bike_id, "message": "Is immediate dispatch possible?"},
        headers=hdr_b,
    )
    assert inq.status_code == 201
    inq_id = inq.get_json()["inquiry"]["id"]

    # Dealer B cannot reply as supplier
    assert (
        client.post(
            f"/api/v1/inquiries/{inq_id}/respond",
            json={"action": "REPLY", "reply_message": "Yes"},
            headers=hdr_b,
        ).status_code
        == 403
    )

    # Dealer A replies and accepts
    rep = client.post(
        f"/api/v1/inquiries/{inq_id}/respond",
        json={"action": "ACCEPT", "reply_message": "Available for immediate transfer."},
        headers=hdr_a,
    )
    assert rep.status_code == 200
    assert rep.get_json()["inquiry"]["status"] == "ACCEPTED"
