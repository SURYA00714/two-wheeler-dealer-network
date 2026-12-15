"""Analytics and algorithmic stock matching / pricing tests."""

from tests.conftest import login_headers


def test_analytics_and_matching(client, seed_data):
    hdr_a = login_headers(client, "DLR-ALPHA1")
    hdr_b = login_headers(client, "DLR-BETA02")

    bike_id = client.post(
        "/api/v1/bikes",
        json={
            "model_id": seed_data["model"].id,
            "variant": "Dark Stealth Black",
            "colour": "Black",
            "manufacturing_year": 2024,
            "chassis_number": "CHS-AN-001",
            "engine_number": "ENG-AN-001",
            "listing_price": "220000.00",
        },
        headers=hdr_a,
    ).get_json()["bike"]["id"]

    dash = client.get("/api/v1/analytics/dashboard", headers=hdr_a)
    assert dash.status_code == 200
    assert dash.get_json()["network"]["available_vehicles"] == 1
    assert dash.get_json()["dealer"]["total_inventory"] == 1

    inv = client.get("/api/v1/analytics/inventory", headers=hdr_a)
    assert inv.status_code == 200
    assert inv.get_json()["manufacturer_distribution"][0]["manufacturer"] == "Royal Enfield"

    tr_stats = client.get("/api/v1/analytics/transfers", headers=hdr_a)
    assert tr_stats.status_code == 200

    match = client.post(
        "/api/v1/matching/bikes",
        json={"manufacturer": "Royal Enfield", "city": "Chennai", "budget": 230000},
        headers=hdr_b,
    )
    assert match.status_code == 200
    assert match.get_json()["matches"][0]["bike_id"] == bike_id
    assert match.get_json()["matches"][0]["match_score"] > 0

    price = client.get(f"/api/v1/matching/pricing-suggestion/{bike_id}", headers=hdr_a)
    assert price.status_code == 200
    assert "suggested_min_price" in price.get_json()
