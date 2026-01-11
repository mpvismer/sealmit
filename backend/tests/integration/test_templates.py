import pytest
import os
import shutil
from app.api import projects

# Assumption: sample_sealm.json exists in project_templates
# We will verify that creating a project with template="sample_sealm.json" populates definitions

def test_list_templates(client):
    response = client.get("/api/projects/templates")
    assert response.status_code == 200
    templates = response.json()
    assert isinstance(templates, list)
    assert "sample_sealm.json" in templates

import stat

def onerror(func, path, exc_info):
    """
    Error handler for ``shutil.rmtree``.

    If the error is due to an access error (read only file)
    it attempts to add write permission and then retries.

    If the error is for another reason it re-raises the error.
    """
    if not os.access(path, os.W_OK):
        # Is the error an access error?
        os.chmod(path, stat.S_IWRITE)
        func(path)
    else:
        raise

def test_create_project_from_template(client):
    project_name = "TemplateTestProj"
    
    # In conftest, PROJECTS_ROOT is patched to a temp dir
    # We should use that path to verify existence
    projects_root = projects.PROJECTS_ROOT
    project_path = os.path.join(projects_root, project_name)
    
    # Cleanup not strictly necessary as tmp_path is fresh per function, but good for local runs/persistence if changed
    if os.path.exists(project_path):
        shutil.rmtree(project_path, onerror=onerror)

    payload = {
        "name": project_name,
        "template": "sample_sealm.json"
    }
    
    response = client.post("/api/projects/", json=payload)
    assert response.status_code == 200
    data = response.json()
    
    assert data["name"] == project_name
    # sample_sealm.json has "definitions"
    assert "definitions" in data
    # Check for a specific key we know exists in sample_sealm.json
    # It has "requirement_base" in "definitions"
    assert "requirement_base" in data["definitions"]

    # Verify directory created
    assert os.path.exists(project_path)
    
    # Clean up
    if os.path.exists(project_path):
        shutil.rmtree(project_path, onerror=onerror)

def test_create_project_from_nonexistent_template(client):
    payload = {
        "name": "FailTemplateProj",
        "template": "nonexistent_template.json"
    }
    response = client.post("/api/projects/", json=payload)
    assert response.status_code == 400
