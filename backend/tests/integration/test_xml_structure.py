
import os
import xml.etree.ElementTree as ET
from app.api import projects, artifacts

def test_xml_structure_hazard_type_attribute(client):
    """
    Verify that the 'risk_hazards.xml' file uses the new XML structure:
    - Root <Artifacts> has type="risk_hazard"
    - Individual <Artifact> tags do NOT have <Type>
    """
    project_name = "StructureTest"
    
    # 1. Create Project
    client.post("/api/projects/", json={
        "name": project_name, 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })

    # 2. Create Risk Hazard
    hazard = {
        "type": "risk_hazard",
        "title": "Structure Check Hazard",
        "severity": "High",
        "hazard_type": "Electrical"
    }
    resp = client.post(f"/api/artifacts/{project_name}/artifacts", json=hazard)
    assert resp.status_code == 200
    
    # 3. Locate the XML file
    # The client fixture overrides PROJECTS_ROOT via module patching.
    # We access the patched path from the module.
    project_path = os.path.join(projects.PROJECTS_ROOT, project_name)
    artifacts_path = os.path.join(project_path, "artifacts")
    xml_file = os.path.join(artifacts_path, "risk_hazards.xml")
    
    assert os.path.exists(xml_file), "risk_hazards.xml should exist"
    
    # 4. Parse and Assert
    tree = ET.parse(xml_file)
    root = tree.getroot()
    
    # Assert root attribute
    print(f"Root attributes: {root.attrib}")
    assert root.tag == "Artifacts"
    assert root.attrib.get("type") == "risk_hazard", "Root element must have type='risk_hazard'"
    
    # Assert child structure
    artifacts_list = root.findall("Artifact")
    assert len(artifacts_list) == 1
    
    artifact = artifacts_list[0]
    # Check for absence of Type tag
    type_tag = artifact.find("Type")
    assert type_tag is None, "Individual Artifact should NOT have a <Type> tag"
    
    # Check that other fields are still there
    assert artifact.find("ID").text is not None
    assert artifact.find("Title").text == "Structure Check Hazard"
    assert artifact.find("Severity").text == "High"
    assert artifact.find("HazardType").text == "Electrical"

def test_xml_structure_mixed_artifacts(client):
    """
    For Requirement artifacts, verify type is 'requirement' on root.
    """
    project_name = "ReqStructureTest"
    client.post("/api/projects/", json={
        "name": project_name, 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })
    
    req = {
        "type": "requirement",
        "title": "Req1",
        "level": "User"
    }
    client.post(f"/api/artifacts/{project_name}/artifacts", json=req)
    
    project_path = os.path.join(projects.PROJECTS_ROOT, project_name)
    # Based on naming convention: requirement_{level} -> requirements_{level}.xml
    # Level name "User" -> id "l1" (from post above? No, id="l1").
    # Wait, the level setup uses id="l1". 
    # Logic in storage:
    # _get_artifact_group_key returns f"requirement_{artifact.level}" (NAME) if level is present
    
    # Let's check the filename logic.
    # storage.py: return f"requirement_{artifact.level}" if artifact.level else ...
    # So it uses the level NAME "User".
    # _get_group_filename: "requirements_user.xml" (lowercase usually? no, storage.py logic: safe_key.replace... safe_key keeps case if alphanumeric)
    # Actually safe_key logic: "".join(c for c in key if c.isalnum() or c in ('_', '-'))
    # key="requirement_User" -> safe_key="requirement_User" -> suffix="User" -> "requirements_User.xml"
    
    xml_file = os.path.join(project_path, "artifacts", "requirements_User.xml")
    assert os.path.exists(xml_file), f"File {xml_file} not found"
    
    tree = ET.parse(xml_file)
    root = tree.getroot()
    
    assert root.attrib.get("type") == "requirement"
    assert len(root.findall("Artifact")) == 1
    assert root.find("Artifact").find("Type") is None
