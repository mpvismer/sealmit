import pytest
import os
import shutil
from fastapi.testclient import TestClient
from app.main import app
from app.api import projects, artifacts

@pytest.fixture(scope="function")
def client(tmp_path):
    """
    Fixture to provide a TestClient with a temporary PROJECTS_ROOT.
    """
    # Override PROJECTS_ROOT to use a temporary directory
    temp_root = str(tmp_path / "projects_data")
    os.makedirs(temp_root, exist_ok=True)
    
    original_projects_root = projects.PROJECTS_ROOT
    original_artifacts_root = artifacts.PROJECTS_ROOT
    
    projects.PROJECTS_ROOT = temp_root
    artifacts.PROJECTS_ROOT = temp_root
    
    with TestClient(app) as c:
        yield c
    
    # Restore original root
    projects.PROJECTS_ROOT = original_projects_root
    artifacts.PROJECTS_ROOT = original_artifacts_root
