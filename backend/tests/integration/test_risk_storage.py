
import os
import xml.etree.ElementTree as ET
from app.api import projects

def test_risk_matrix_storage(client):
    """
    Verify that:
    1. RiskMatrixArtifacts are stored in risk_matrix.xml
    2. CAUSES traces between Cause/Hazard/Harm in the matrix are NOT stored in traces.xml
    3. Traces ARE synthesized when loading the project
    """
    project_name = "RiskStorageTest"
    client.post("/api/projects/", json={
        "name": project_name, 
        "levels": [{"name": "User", "id": "l1"}]
    })

    # Create Components
    cause = client.post(f"/api/artifacts/{project_name}/artifacts", json={
        "type": "risk_cause", "title": "Cause 1", "probability": "Probable"
    }).json()
    
    hazard = client.post(f"/api/artifacts/{project_name}/artifacts", json={
        "type": "risk_hazard", "title": "Hazard 1", "severity": "S1"
    }).json()
    
    harm = client.post(f"/api/artifacts/{project_name}/artifacts", json={
        "type": "risk_harm", "title": "Harm 1", "severity": "Severe"
    }).json()

    # Create Risk Matrix Artifact (linking them)
    matrix_art = client.post(f"/api/artifacts/{project_name}/artifacts", json={
        "type": "risk_matrix", 
        "title": "Row 1",
        "cause_id": cause["id"], 
        "hazard_id": hazard["id"], 
        "harm_id": harm["id"]
    }).json()

    # Check that RiskArtifact is created
    assert matrix_art["type"] == "risk_matrix"
    
    # Check Filesystem
    project_path = os.path.join(projects.PROJECTS_ROOT, project_name)
    artifacts_path = os.path.join(project_path, "artifacts")
    
    # 1. Verify risk_matrix.xml exists
    matrix_file = os.path.join(artifacts_path, "risk_matrix.xml")
    assert os.path.exists(matrix_file), "risk_matrix.xml should exist"
    
    tree = ET.parse(matrix_file)
    root = tree.getroot()
    assert root.attrib.get("type") == "risk_matrix"
    rows = root.findall("Artifact")
    assert len(rows) == 1
    assert rows[0].find("CauseID").text == cause["id"]
    assert rows[0].find("HazardID").text == hazard["id"]
    assert rows[0].find("HarmID").text == harm["id"]

    # 2. Verify traces.xml does NOT contain the redundant traces
    # Note: creating a RiskMatrixArtifact does NOT implicitly creating trace objects via the API strictly speaking,
    # BUT the artifact creation logic in `artifacts.py` typically just saves the artifact. 
    # However, `load_project` synthesizes them.
    # If we haven't manually created traces, traces.xml should be empty.
    # Let's manually create a redundant trace to test the filtering logic.
    
    client.post(f"/api/artifacts/{project_name}/traces", json={
        "source_id": cause["id"], "target_id": hazard["id"], "type": "causes"
    })
    
    # Force a save? The post above saves triggers a save_draft.
    # So now traces.xml should NOT have this trace because it's implied by the matrix artifact.
    
    traces_file = os.path.join(project_path, "traces.xml")
    if os.path.exists(traces_file):
        t_tree = ET.parse(traces_file)
        t_root = t_tree.getroot()
        trace_elems = t_root.findall("Trace")
        # Should be empty or file shouldn't exist/contain this specific trace
        for t in trace_elems:
            src = t.find("SourceID").text
            tgt = t.find("TargetID").text
            if src == cause["id"] and tgt == hazard["id"]:
                assert False, "Trace between Cause and Hazard should NOT be in traces.xml if Risk Matrix covers it"

    # 3. Verify Loading synthesizes traces
    # We get the project state via API
    resp = client.get(f"/api/projects/{project_name}")
    state = resp.json()
    
    traces = state["traces"]
    # We expect 2 synthesized traces: Cause->Hazard, Hazard->Harm
    found_ch = False
    found_hh = False
    for t in traces:
        if t["source_id"] == cause["id"] and t["target_id"] == hazard["id"] and t["type"] == "causes":
            found_ch = True
        if t["source_id"] == hazard["id"] and t["target_id"] == harm["id"] and t["type"] == "causes":
            found_hh = True
            
    assert found_ch, "Cause->Hazard trace should be synthesized"
    assert found_hh, "Hazard->Harm trace should be synthesized"
