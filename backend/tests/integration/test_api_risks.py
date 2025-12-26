import pytest
from app.core.models import ArtifactType

def test_risk_management_flow(client):
    # 1. Create Project
    project_data = {
        "name": "RiskTestProject",
        "levels": [{"id": "User", "name": "User", "description": "User Needs"}],
        "settings": {}
    }
    response = client.post("/api/projects/", json=project_data)
    assert response.status_code == 200
    config = response.json()
    assert "hazard_types" in config
    assert "Electrical" in config["hazard_types"]

    # 2. Update Hazard Types
    new_types = ["Radiation", "Chemical", "Biological"]
    response = client.put(f"/api/projects/RiskTestProject/hazard-types", json=new_types)
    assert response.status_code == 200
    updated_types = response.json()
    assert "Radiation" in updated_types
    assert "Electrical" not in updated_types

    # 3. Create Hazard with new fields
    hazard_data = {
        "type": "risk_hazard",
        "title": "X-Ray Leak",
        "severity": "High",
        "hazard_type": "Radiation",
        "hazard_type": "Radiation",
        "description": "Caused by shielding failure"
    }
    
    response = client.post("/api/artifacts/RiskTestProject/artifacts", json=hazard_data)
    assert response.status_code == 200
    hazard = response.json()
    assert hazard["hazard_type"] == "Radiation"
    assert hazard["description"] == "Caused by shielding failure"

    # 4. Create Cause with notes
    cause_data = {
        "type": "risk_cause",
        "title": "Shield Crack",
        "probability": "Low",
        "probability": "Low",
        "description": "Inspector error"
    }
    response = client.post("/api/artifacts/RiskTestProject/artifacts", json=cause_data)
    assert response.status_code == 200
    cause = response.json()
    assert cause["description"] == "Inspector error"

    # 5. Create Verification Activity with Configuration
    ver_data = {
        "type": "verification_activity",
        "title": "Verify Shield",
        "method": "test",
        "configuration": "Lab Setup B",
        "setup": "Power on",
        "procedure": "Measure radiation"
    }
    response = client.post("/api/artifacts/RiskTestProject/artifacts", json=ver_data)
    assert response.status_code == 200
    ver = response.json()
    assert ver["configuration"] == "Lab Setup B"
    # assert ver["passed"] # Should fail if accessed? Or it wasn't returned? Field removed from model, so checking logic.
    # If passed is removed from model, it won't be in JSON response unless BaseArtifact has extra fields? 
    # BaseArtifact has attributes dict, but strict fields are defined in subclass.
    assert "passed" not in ver

def test_risk_harm_crud(client):
    project_name = "HarmProject"
    # 0. Create Project
    client.post("/api/projects/", json={
        "name": project_name,
        "levels": [{"id": "User", "name": "User", "description": "User Needs"}],
        "settings": {}
    })

    # 1. Create Harm
    harm_data = {
        "type": "risk_harm",
        "title": "Serious Injury",
        "severity": "S1",
        "clinical_rationale": "Patient hospitalization"
    }
    response = client.post(f"/api/artifacts/{project_name}/artifacts", json=harm_data)
    assert response.status_code == 200
    harm = response.json()
    assert harm["severity"] == "S1"
    assert harm["clinical_rationale"] == "Patient hospitalization"

    # 2. Update Harm
    harm_id = harm["id"]
    update_data = {
        "id": harm_id,
        "type": "risk_harm",
        "title": "Serious Injury Updated",
        "severity": "S2",
        "clinical_rationale": "Updated rationale"
    }
    response = client.put(f"/api/artifacts/{project_name}/artifacts/{harm_id}", json=update_data)
    assert response.status_code == 200
    updated = response.json()
    assert updated["severity"] == "S2"

def test_artifact_renaming_updates_traces(client):
    """Verify that renaming an artifact updates linked traces."""
    project_name = "RenameProject"
    # 0. Create Project
    client.post("/api/projects/", json={
        "name": project_name,
        "levels": [{"id": "User", "name": "User", "description": "User Needs"}],
        "settings": {}
    })

    # 1. Create Source (Hazard)
    haz_data = {
        "type": "risk_hazard", 
        "title": "Haz1", 
        "id": "HAZ-ORIG",
        "severity": "High",
        "hazard_type": "Generic"
    }
    response = client.post(f"/api/artifacts/{project_name}/artifacts", json=haz_data)
    assert response.status_code == 200, f"Hazard creation failed: {response.text}"

    # 2. Create Target (Cause)
    cause_data = {
        "type": "risk_cause", 
        "title": "Cause1", 
        "id": "CAUSE-1",
        "probability": "Medium"
    }
    response = client.post(f"/api/artifacts/{project_name}/artifacts", json=cause_data)
    assert response.status_code == 200, f"Cause creation failed: {response.text}"

    # 3. Create Trace (Cause -> Hazard)
    trace_data = {
        "source_id": "CAUSE-1",
        "target_id": "HAZ-ORIG",
        "type": "causes"
    }
    response = client.post(f"/api/artifacts/{project_name}/traces", json=trace_data)
    assert response.status_code == 200

    # 4. Rename Hazard (HAZ-ORIG -> HAZ-NEW)
    rename_data = {
        "id": "HAZ-NEW", # New ID
        "type": "risk_hazard",
        "title": "Haz1 Renamed"
    }
    response = client.put(f"/api/artifacts/{project_name}/artifacts/HAZ-ORIG", json=rename_data)
    assert response.status_code == 200, f"Renaming failed: {response.text}"
    assert response.json()["id"] == "HAZ-NEW"

    # 5. Verify Trace Updated
    # We need to fetch the project state or check artifacts to see traces
    # The API doesn't expose traces directly easily for a single artifact without fetching project
    # But we can check if the trace exists in the full project dump
    response = client.get(f"/api/projects/{project_name}")
    project_state = response.json()
    
    traces = project_state["traces"]
    found_trace = False
    for t in traces:
        if t["source_id"] == "CAUSE-1" and t["target_id"] == "HAZ-NEW":
            found_trace = True
            break
    
    assert found_trace, "Trace target_id should have been updated to HAZ-NEW"

    # 6. Verify Old ID is gone
    assert "HAZ-ORIG" not in project_state["artifacts"]
    assert "HAZ-NEW" in project_state["artifacts"]
