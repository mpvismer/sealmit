def test_create_requirement(client):
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })
    
    req = {
        "type": "requirement",
        "title": "Login",
        "level": "User"
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=req)
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Login"
    assert data["id"] is not None
    assert data["type"] == "requirement"
    assert data["grouping_id"] == "l1" # Should be resolved from level

def test_create_requirement_with_notes(client):
    """Verify that description (Notes) and justification are persisted correctly."""
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })
    
    req = {
        "type": "requirement",
        "title": "Notes Req",
        "level": "User",
        "description": "These are my notes",
        "justification": "Because I said so"
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=req)
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Notes Req"
    assert data["description"] == "These are my notes"
    assert data["justification"] == "Because I said so"

def test_create_risk_hazard(client):
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })
    
    hazard = {
        "type": "risk_hazard",
        "title": "Fire",
        "severity": "High"
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=hazard)
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Fire"
    assert data["severity"] == "High"
    assert data["type"] == "risk_hazard"

def test_create_trace(client):
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })
    
    # Create requirement
    req_resp = client.post("/api/artifacts/TestProject/artifacts", json={
        "type": "requirement", "title": "Req1", "level": "User"
    })
    assert req_resp.status_code == 200, req_resp.text
    req = req_resp.json()
    
    # Create verification
    ver_resp = client.post("/api/artifacts/TestProject/artifacts", json={
        "type": "verification_activity", "title": "Test1", "method": "test"
    })
    assert ver_resp.status_code == 200, ver_resp.text
    ver = ver_resp.json()
    
    # Create trace
    trace = {
        "source_id": ver["id"],
        "target_id": req["id"],
        "type": "verifies"
    }
    response = client.post("/api/artifacts/TestProject/traces", json=trace)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["source_id"] == ver["id"]
    assert data["target_id"] == req["id"]
    assert data["type"] == "verifies"

def test_commit_changes(client):
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "levels": [{"name": "User", "id": "l1", "parent_id": None}]
    })
    
    response = client.post("/api/artifacts/TestProject/commit", json={"message": "Initial commit"})
    assert response.status_code == 200
