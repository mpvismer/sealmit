def test_create_project(client):
    response = client.post("/api/projects/", json={
        "name": "TestProject", 
        "definitions": {
            "requirement": {
                "fields": [
                    {"id": "level", "label": "Level", "type": "select"},
                    {"id": "parent_ids", "label": "Parents", "type": "multi-select"}
                ]
            }
        },
        "project_navigation": {
            "requirement": {"label": "Requirements", "type": "group"}
        }
    })
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "TestProject"
    assert "requirement" in data["definitions"]

def test_create_duplicate_project(client):
    payload = {
        "name": "TestProject", 
        "definitions": {}
    }
    client.post("/api/projects/", json=payload)
    response = client.post("/api/projects/", json=payload)
    assert response.status_code == 400

def test_list_projects(client):
    client.post("/api/projects/", json={"name": "Proj1", "definitions": {}})
    client.post("/api/projects/", json={"name": "Proj2", "definitions": {}})
    
    response = client.get("/api/projects/")
    assert response.status_code == 200
    projects = response.json()
    assert "Proj1" in projects
    assert "Proj2" in projects

def test_get_project(client):
    client.post("/api/projects/", json={
        "name": "TestProject", 
        "definitions": {"req": {}}
    })
    
    response = client.get("/api/projects/TestProject")
    assert response.status_code == 200
    data = response.json()
    assert data["config"]["name"] == "TestProject"
    assert "req" in data["config"]["definitions"]

def test_get_nonexistent_project(client):
    response = client.get("/api/projects/NonExistent")
    assert response.status_code == 404

