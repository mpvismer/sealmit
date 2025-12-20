
import os
import shutil
from storage import GitStorage
from models import ProjectState, ProjectConfig

def test_git_storage():
    print("Starting test")
    project_path = "c:/projects/sealmit/projects_data/test_debug_project"
    if os.path.exists(project_path):
        shutil.rmtree(project_path)
    
    os.makedirs(project_path)
    
    print("Creating GitStorage")
    with GitStorage(project_path) as storage:
        print("GitStorage created")
        config = ProjectConfig(name="test_debug_project")
        state = ProjectState(config=config, artifacts={}, traces=[])
        storage.save_draft(state)
        storage.commit("Initial commit")
        print("Commit done")
    
    print("Test finished")

if __name__ == "__main__":
    test_git_storage()
