import pytest
import os
import shutil
from fastapi.testclient import TestClient
from app.main import app
from app.core.models import ProjectConfig, RequirementLevel, ProjectSettings

# Test client
client = TestClient(app)

PROJECTS_ROOT = "c:/projects/sealmit/projects_data"
TEST_PROJECT_NAME = "TestHierarchyProject"

import stat
import time

def on_rm_error(func, path, exc_info):
    """
    Error handler for ``shutil.rmtree``.
    If the error is due to an access error (read only file)
    it attempts to add write permission and then retries.
    If the error is for another reason it re-raises the error.
    Usage : ``shutil.rmtree(path, onerror=on_rm_error)``
    """
    # Is the error an access error?
    os.chmod(path, stat.S_IWRITE)
    try:
        func(path)
    except Exception:
        pass

@pytest.fixture(scope="module", autouse=True)
def setup_teardown():
    # Setup: Clean up any existing test project
    project_path = os.path.join(PROJECTS_ROOT, TEST_PROJECT_NAME)
    if os.path.exists(project_path):
        # Retry cleanup a few times
        for _ in range(3):
            try:
                shutil.rmtree(project_path, onerror=on_rm_error)
                break
            except Exception:
                time.sleep(0.5)
    
    # Create test project with 3 levels
    config = {
        "name": TEST_PROJECT_NAME,
        "levels": [
            {"id": "lvl_user", "name": "User Needs", "description": "L1", "parent_id": None},
            {"id": "lvl_system", "name": "System Requirements", "description": "L2", "parent_id": "lvl_user"},
            {"id": "lvl_sw", "name": "Software Requirements", "description": "L3", "parent_id": "lvl_system"}
        ],
        "categories": {},
        "settings": {
            "enforce_single_parent": False,
            "prevent_orphans_at_lower_levels": False
        },
        "risk_matrix": {}
    }
    response = client.post("/api/projects/", json=config)
    assert response.status_code == 200

    yield

    # Teardown
    if os.path.exists(project_path):
         # Retry cleanup a few times
        for _ in range(3):
            try:
                shutil.rmtree(project_path, onerror=on_rm_error)
                break
            except Exception:
                time.sleep(0.5)

def test_valid_hierarchy():
    """Test valid parent-child relationships (L2 -> L1, L3 -> L2)."""
    # Create L1 Requirement
    req_l1 = {
        "type": "requirement",
        "title": "User Need 1",
        "level": "User Needs",
        "grouping_id": "lvl_user",
        "parent_id": None
    }
    resp1 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l1)
    assert resp1.status_code == 200
    id_l1 = resp1.json()["id"]

    # Create L2 Requirement (Parent = L1) -> VALID
    req_l2 = {
        "type": "requirement",
        "title": "System Req 1",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_id": id_l1
    }
    resp2 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l2)
    assert resp2.status_code == 200
    id_l2 = resp2.json()["id"]

    # Create L3 Requirement (Parent = L2) -> VALID
    req_l3 = {
        "type": "requirement",
        "title": "SW Req 1",
        "level": "Software Requirements",
        "grouping_id": "lvl_sw",
        "parent_id": id_l2
    }
    resp3 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l3)
    assert resp3.status_code == 200

def test_invalid_skip_level():
    """Test invalid skip-level relationship (L3 -> L1)."""
    req_l1 = {
        "type": "requirement",
        "title": "User Need Skip",
        "level": "User Needs", 
        "grouping_id": "lvl_user",
        "parent_id": None
    }
    resp1 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l1)
    id_l1 = resp1.json()["id"]

    # Try to create L3 Requirement pointing to L1 -> INVALID
    req_l3_bad = {
        "type": "requirement",
        "title": "SW Req Skip",
        "level": "Software Requirements",
        "grouping_id": "lvl_sw",
        "parent_id": id_l1
    }
    resp_bad = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l3_bad)
    assert resp_bad.status_code == 400
    assert "Invalid parent level" in resp_bad.json()["detail"]

def test_invalid_same_level():
    """Test invalid same-level relationship (L2 -> L2)."""
    # Create L2 Req
    req_l2_a = {
        "type": "requirement",
        "title": "System Req A",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_id": None # Orphan allowed
    }
    resp_a = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l2_a)
    id_l2_a = resp_a.json()["id"]

    # Try to create L2 Req pointing to L2 Req -> INVALID
    req_l2_b = {
        "type": "requirement",
        "title": "System Req B",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_id": id_l2_a
    }
    resp_b = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l2_b)
    assert resp_b.status_code == 400
    assert "Invalid parent level" in resp_b.json()["detail"]

def test_top_level_cannot_have_parent():
    """Test that top-level requirements cannot have parents."""
    # Create L1 Req (Top Level)
    req_l1_a = {
        "type": "requirement",
        "title": "User Need A",
        "level": "User Needs",
        "grouping_id": "lvl_user",
        "parent_id": None
    }
    resp_a = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l1_a)
    id_l1_a = resp_a.json()["id"]

    # Try to create another Top Level Req pointing to the first one -> INVALID
    req_l1_b = {
        "type": "requirement",
        "title": "User Need B (Bad)",
        "level": "User Needs",
        "grouping_id": "lvl_user",
        "parent_id": id_l1_a
    }
    resp_b = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_l1_b)
    assert resp_b.status_code == 400
    assert "Top-level requirements cannot have parents" in resp_b.json()["detail"]

def test_multiple_parents_default():
    """Test multiple parents capability (allowed by default)."""
    # Create 2 L1 Reqs
    r1 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json={
        "type": "requirement", "title": "P1", "level": "User Needs", "grouping_id": "lvl_user", "parent_id": None
    }).json()
    r2 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json={
        "type": "requirement", "title": "P2", "level": "User Needs", "grouping_id": "lvl_user", "parent_id": None
    }).json()

    # Create L2 Req with BOTH parents
    req_multi = {
        "type": "requirement",
        "title": "Multi Parent Req",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_ids": [r1["id"], r2["id"]]
    }
    resp = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_multi)
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["parent_ids"]) == 2
    assert r1["id"] in data["parent_ids"]
    assert r2["id"] in data["parent_ids"]

def test_enforce_single_parent():
    """Test enforce_single_parent setting."""
    # Enable setting
    client.put(f"/api/projects/{TEST_PROJECT_NAME}/settings", json={
        "enforce_single_parent": True,
        "prevent_orphans_at_lower_levels": False
    })

    # Create 2 L1 Reqs
    r1 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json={
        "type": "requirement", "title": "P1", "level": "User Needs", "grouping_id": "lvl_user"
    }).json()
    r2 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json={
        "type": "requirement", "title": "P2", "level": "User Needs", "grouping_id": "lvl_user"
    }).json()

    # Try to create L2 Req with BOTH parents -> INVALID
    req_multi = {
        "type": "requirement",
        "title": "Multi Parent Req Bad",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_ids": [r1["id"], r2["id"]]
    }
    resp = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_multi)
    assert resp.status_code == 400
    assert "single parent" in resp.json()["detail"]

    # Revert setting
    client.put(f"/api/projects/{TEST_PROJECT_NAME}/settings", json={
        "enforce_single_parent": False,
        "prevent_orphans_at_lower_levels": False
    })

def test_prevent_orphans():
    """Test prevent_orphans_at_lower_levels setting."""
    # Enable setting
    client.put(f"/api/projects/{TEST_PROJECT_NAME}/settings", json={
        "enforce_single_parent": False,
        "prevent_orphans_at_lower_levels": True
    })

    # Try to create L2 Req with NO parents -> INVALID
    req_orphan = {
        "type": "requirement",
        "title": "Orphan Req",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_ids": []
    }
    resp = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_orphan)
    assert resp.status_code == 400
    assert "orphan" in resp.json()["detail"]

    # Create L2 with parent -> VALID
    # (Need a parent first)
    r1 = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json={
        "type": "requirement", "title": "P1", "level": "User Needs", "grouping_id": "lvl_user"
    }).json()

    req_valid = {
        "type": "requirement",
        "title": "Non Orphan Req",
        "level": "System Requirements",
        "grouping_id": "lvl_system",
        "parent_ids": [r1["id"]]
    }
    resp_valid = client.post(f"/api/artifacts/{TEST_PROJECT_NAME}/artifacts", json=req_valid)
    assert resp_valid.status_code == 200

    # Revert setting
    client.put(f"/api/projects/{TEST_PROJECT_NAME}/settings", json={
        "enforce_single_parent": False,
        "prevent_orphans_at_lower_levels": False
    })
