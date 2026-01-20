import pytest
from app.api.artifacts import create_artifact


def test_auto_generate_id_with_prefix_dash(client):
    """Test auto-generation for prefix ending in dash."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestIdGenDash",
            "definitions": {
                "requirement": {
                    "fields": {"id": {"unique": True, "prefix": "REQ-"}, "title": {}}
                }
            },
        },
    )

    # 1. Create first artifact (should be REQ-1)
    resp1 = client.post(
        "/api/artifacts/TestIdGenDash/artifacts",
        json={"type": "requirement", "fields": {"title": "First"}},
    )
    assert resp1.status_code == 200, resp1.text
    data1 = resp1.json()
    assert data1["fields"]["id"] == "REQ-1"

    # 2. Create second artifact (should be REQ-2)
    resp2 = client.post(
        "/api/artifacts/TestIdGenDash/artifacts",
        json={"type": "requirement", "fields": {"title": "Second"}},
    )
    assert resp2.status_code == 200
    data2 = resp2.json()
    assert data2["fields"]["id"] == "REQ-2"


def test_auto_generate_id_with_prefix_no_dash(client):
    """Test auto-generation for prefix without dash (should add dash)."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestIdGenNoDash",
            "definitions": {
                "hazard": {
                    "fields": {"id": {"unique": True, "prefix": "HAZ"}, "title": {}}
                }
            },
        },
    )

    # 1. Create first artifact (should be HAZ-1)
    resp1 = client.post(
        "/api/artifacts/TestIdGenNoDash/artifacts",
        json={"type": "hazard", "fields": {"title": "Fire"}},
    )
    assert resp1.status_code == 200, resp1.text
    data1 = resp1.json()
    assert data1["fields"]["id"] == "HAZ-1"


def test_auto_generate_id_respects_custom_ids(client):
    """Test that auto-generation respects manually created IDs (MAX+1)."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestIdGenCustom",
            "definitions": {
                "requirement": {
                    "fields": {"id": {"unique": True, "prefix": "REQ-"}, "title": {}}
                }
            },
        },
    )

    # 1. Create manually REQ-10
    resp1 = client.post(
        "/api/artifacts/TestIdGenCustom/artifacts",
        json={"type": "requirement", "fields": {"id": "REQ-10", "title": "Manual"}},
    )
    assert resp1.status_code == 200

    # 2. Auto-generate next (should be REQ-11, skipping 1..9)
    resp2 = client.post(
        "/api/artifacts/TestIdGenCustom/artifacts",
        json={"type": "requirement", "fields": {"title": "Auto"}},
    )
    assert resp2.status_code == 200
    data2 = resp2.json()
    assert data2["fields"]["id"] == "REQ-11"


def test_auto_generate_id_fallback_uuid(client):
    """Test fallback to UUID if no prefix configured."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestIdGenUUID",
            "definitions": {"blob": {"fields": {"id": {"unique": True}, "data": {}}}},
        },
    )

    resp = client.post(
        "/api/artifacts/TestIdGenUUID/artifacts",
        json={"type": "blob", "fields": {"data": "stuff"}},
    )
    assert resp.status_code == 200
    data = resp.json()
    import uuid

    # Check if a valid UUID
    try:
        uuid_obj = uuid.UUID(data["fields"]["id"])
        assert str(uuid_obj) == data["fields"]["id"]
    except ValueError:
        pytest.fail("ID is not a valid UUID")
