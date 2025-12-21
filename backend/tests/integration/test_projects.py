def test_create_project(client):
    response = client.post("/api/projects/", json={
        "name": "TestProject", 
        "groupings": [
            {"name": "User", "level": 1},
            {"name": "System", "level": 2}
        ]
    })
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "TestProject"
    assert "User" in [g["name"] for g in data["groupings"]]

def test_create_duplicate_project(client):
    payload = {
        "name": "TestProject", 
        "groupings": [{"name": "User", "level": 1}]
    }
    client.post("/api/projects/", json=payload)
    response = client.post("/api/projects/", json=payload)
    assert response.status_code == 400

def test_list_projects(client):
    client.post("/api/projects/", json={"name": "Proj1", "groupings": [{"name": "User", "level": 1}]})
    client.post("/api/projects/", json={"name": "Proj2", "groupings": [{"name": "User", "level": 1}]})
    
    response = client.get("/api/projects/")
    assert response.status_code == 200
    projects = response.json()
    assert "Proj1" in projects
    assert "Proj2" in projects

def test_get_project(client):
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "groupings": [{"name": "User", "level": 1}]
    })
    
    response = client.get("/api/projects/TestProject")
    assert response.status_code == 200
    data = response.json()
    assert data["config"]["name"] == "TestProject"

def test_get_nonexistent_project(client):
    response = client.get("/api/projects/NonExistent")
    assert response.status_code == 404
