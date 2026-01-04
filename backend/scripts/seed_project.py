import requests
import json
import os
import sys

API_URL = "http://localhost:8000/api"
TEMPLATE_PATH = r"c:\projects\sealmit\project_templates\sample_sealm.json"

def seed_project():
    print(f"Reading template from {TEMPLATE_PATH}")
    with open(TEMPLATE_PATH, 'r') as f:
        template_data = json.load(f)

    project_name = "sample_sealm"
    # Ensure name in template matches
    template_data['name'] = project_name

    # Check if project exists
    print(f"Checking if project {project_name} exists...")
    try:
        r = requests.get(f"{API_URL}/projects/{project_name}")
        if r.status_code == 200:
            print("Project exists. Updating config...")
            # Update config
            r = requests.put(f"{API_URL}/projects/{project_name}/config", json=template_data)
            if r.status_code == 200:
                print("Config updated successfully.")
            else:
                print(f"Failed to update config: {r.text}")
                sys.exit(1)
        else:
            print("Project does not exist. Creating...")
            r = requests.post(f"{API_URL}/projects/", json=template_data)
            if r.status_code == 200:
                print("Project created successfully.")
            else:
                print(f"Failed to create project: {r.text}")
                sys.exit(1)
                
    except Exception as e:
        print(f"Error communicating with API: {e}")
        sys.exit(1)

if __name__ == "__main__":
    seed_project()
