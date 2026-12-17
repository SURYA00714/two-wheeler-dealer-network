"""Inventory, serial masking, photo validation, and search tests."""

import io
from PIL import Image
from tests.conftest import login_headers


def _png_bytes(color=(37, 99, 235)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (64, 48), color).save(buf, format="PNG")
    return buf.getvalue()


def _create_bike(client, headers, model_id, chassis="ME3U3S5C1NA000001", engine="U3S5C1NA000001", price="195000.00"):
    return client.post(
        "/api/v1/bikes",
        json={
            "model_id": model_id,
            "variant": "Signals Marsh Grey",
            "colour": "Grey",
            "manufacturing_year": 2024,
            "chassis_number": chassis,
            "engine_number": engine,
            "listing_price": price,
            "description": "Brand new unit",
        },
        headers=headers,
    )


def test_create_bike_duplicate_serials_and_masking(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")
    model_id = seed_data["model"].id

    r1 = _create_bike(client, hdr_a, model_id)
    assert r1.status_code == 201
    bike = r1.get_json()["bike"]
    assert bike["chassis_number"] == "ME3U3S5C1NA000001"

    # Duplicate chassis/engine rejected across any dealer
    r_dup = _create_bike(client, hdr_b, model_id)
    assert r_dup.status_code == 409

    # Partner dealer sees masked serials
    r_view = client.get(f"/api/v1/bikes/{bike['id']}", headers=hdr_b)
    assert r_view.status_code == 200
    viewed = r_view.get_json()["bike"]
    assert viewed["chassis_number"].endswith("0001")
    assert viewed["chassis_number"].startswith("****")


def test_unauthorized_bike_update_and_archive(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")
    bike_id = _create_bike(client, hdr_a, seed_data["model"].id).get_json()["bike"]["id"]

    assert client.put(f"/api/v1/bikes/{bike_id}", json={"listing_price": "190000"}, headers=hdr_b).status_code == 403
    assert client.delete(f"/api/v1/bikes/{bike_id}", headers=hdr_b).status_code == 403

    upd = client.put(f"/api/v1/bikes/{bike_id}", json={"listing_price": "190000.00"}, headers=hdr_a)
    assert upd.status_code == 200
    assert upd.get_json()["bike"]["listing_price"] == "190000.00"


def test_photo_upload_validation(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    bike_id = _create_bike(client, hdr_a, seed_data["model"].id).get_json()["bike"]["id"]

    bad = client.post(
        f"/api/v1/bikes/{bike_id}/photos",
        data={"photos": (io.BytesIO(b"not-an-image"), "malware.exe"), "image_type": "PRIMARY"},
        content_type="multipart/form-data",
        headers=hdr_a,
    )
    assert bad.status_code == 422

    good = client.post(
        f"/api/v1/bikes/{bike_id}/photos",
        data={"photos": (io.BytesIO(_png_bytes()), "front.png"), "image_type": "PRIMARY", "image_side": "FRONT"},
        content_type="multipart/form-data",
        headers=hdr_a,
    )
    assert good.status_code == 201
    assert good.get_json()["photos"][0]["image_side"] == "FRONT"
    assert good.get_json()["photos"][0]["image_url"].startswith("data:image/webp;base64,")


def test_draft_requires_four_side_photos_before_publish(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")

    draft = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "bike_name": "Royal Enfield Classic 350",
            "variant": "Signals",
            "colour": "Marsh Grey",
            "manufacturing_year": 2024,
            "emission_standard": "BS6",
            "chassis_number": "CHS-4SIDE-001",
            "engine_number": "ENG-4SIDE-001",
            "listing_price": "198000.00",
            "is_draft": True,
        },
        headers=hdr_a,
    )
    assert draft.status_code == 201
    bike_id = draft.get_json()["bike"]["id"]
    assert draft.get_json()["bike"]["availability_status"] == "DRAFT"

    # Cannot publish with missing sides
    pub_fail = client.post(f"/api/v1/bikes/{bike_id}/publish", headers=hdr_a)
    assert pub_fail.status_code == 422

    # Non-owner cannot upload or delete photos
    unauth = client.post(
        f"/api/v1/bikes/{bike_id}/photos",
        data={"photos": (io.BytesIO(b"\x89PNG\r\n\x1a\n"), "f.png"), "image_side": "FRONT"},
        content_type="multipart/form-data",
        headers=hdr_b,
    )
    assert unauth.status_code == 403

    # Upload all 4 sides
    for side in ("FRONT", "BACK", "LEFT", "RIGHT"):
        up = client.post(
            f"/api/v1/bikes/{bike_id}/photos",
            data={"photos": (io.BytesIO(_png_bytes()), f"{side}.png"), "image_side": side},
            content_type="multipart/form-data",
            headers=hdr_a,
        )
        assert up.status_code == 201

    # Publish now succeeds
    pub_ok = client.post(f"/api/v1/bikes/{bike_id}/publish", headers=hdr_a)
    assert pub_ok.status_code == 200
    assert pub_ok.get_json()["bike"]["availability_status"] == "AVAILABLE"
    assert len(pub_ok.get_json()["bike"]["photos"]) == 4


def test_search_and_filter_network_inventory(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    _create_bike(client, hdr_a, seed_data["model"].id, "CHS000001", "ENG000001", "195000")
    _create_bike(client, hdr_a, seed_data["model"].id, "CHS000002", "ENG000002", "210000")

    hdr_b = login_headers(client, "DLR-BETA02")
    r = client.get("/api/v1/bikes?manufacturer=Royal&price_max=200000&city=Chennai", headers=hdr_b)
    assert r.status_code == 200
    bikes = r.get_json()["bikes"]
    assert len(bikes) == 1
    assert bikes[0]["listing_price"] == "195000.00"

    # Dealer A does NOT see their own bikes in Network Inventory (own_only=false)
    r_self = client.get("/api/v1/bikes", headers=hdr_a)
    assert r_self.status_code == 200
    assert len(r_self.get_json()["bikes"]) == 0


def test_optional_serials_contact_phone_and_strict_validation(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")

    # Create bike WITHOUT chassis_number or engine_number, WITH custom contact_phone
    ok = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "variant": "BS6",
            "colour": "Matte Black",
            "manufacturing_year": 2023,
            "emission_standard": "BS6",
            "contact_phone": "+919876500001",
            "listing_price": "185000",
        },
        headers=hdr_a,
    )
    assert ok.status_code == 201
    bike = ok.get_json()["bike"]
    assert bike["chassis_number"] is None
    assert bike["engine_number"] is None
    assert bike["contact_phone"] == "+919876500001"

    # Reject invalid colour, listing_price <= 0, and invalid phone with 422
    bad = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "variant": "BS6",
            "colour": "12345",
            "manufacturing_year": 2023,
            "contact_phone": "abc",
            "listing_price": "-100",
        },
        headers=hdr_a,
    )
    assert bad.status_code == 422
    details = bad.get_json()["error"]["details"]
    assert "colour" in details
    assert "contact_phone" in details
    assert "listing_price" in details


def test_edit_all_fields_including_chassis_engine_and_registration(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")

    create_resp = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "bike_name": "Royal Enfield Classic",
            "variant": "Signals",
            "colour": "Marsh Grey",
            "manufacturing_year": 2023,
            "emission_standard": "BS6",
            "registration_number": "TN01AB1234",
            "chassis_number": "CHS990011",
            "engine_number": "ENG990011",
            "listing_price": "190000",
        },
        headers=hdr_a,
    )
    assert create_resp.status_code == 201
    bike_id = create_resp.get_json()["bike"]["id"]

    # Non-owner sees masked registration, chassis, and engine numbers
    pub_view = client.get(f"/api/v1/bikes/{bike_id}", headers=hdr_b)
    assert pub_view.status_code == 200
    pub_bike = pub_view.get_json()["bike"]
    assert pub_bike["registration_number"] == "******1234"
    assert pub_bike["chassis_number"] == "*****0011"
    assert pub_bike["engine_number"] == "*****0011"

    # Owner can edit chassis, engine, registration, and all other fields after adding
    upd = client.put(
        f"/api/v1/bikes/{bike_id}",
        json={
            "bike_name": "Royal Enfield Classic 350 Updated",
            "variant": "Dark Stealth",
            "colour": "Stealth Black",
            "manufacturing_year": 2024,
            "emission_standard": "BS6",
            "registration_number": "TN02CD5678",
            "chassis_number": "CHS990022",
            "engine_number": "ENG990022",
            "contact_phone": "9876501122",
            "listing_price": "205000",
        },
        headers=hdr_a,
    )
    assert upd.status_code == 200
    updated = upd.get_json()["bike"]
    assert updated["bike_name"] == "Royal Enfield Classic 350 Updated"
    assert updated["registration_number"] == "TN02CD5678"
    assert updated["chassis_number"] == "CHS990022"
    assert updated["engine_number"] == "ENG990022"
    assert updated["contact_phone"] == "9876501122"

    # Duplicate registration number on another bike returns 409
    dup_reg = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "variant": "Base",
            "colour": "Red",
            "manufacturing_year": 2024,
            "registration_number": "TN02CD5678",
            "listing_price": "175000",
        },
        headers=hdr_a,
    )
    assert dup_reg.status_code == 409
