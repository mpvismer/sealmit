
import requests
import json
import uuid

url = "http://localhost:8000/api/projects/"
project_name = f"VerifyFix_{uuid.uuid4().hex[:8]}"

payload = {
    "name": project_name,
    "levels": [
        { "id": "lvl_user", "name": "User", "description": "User-facing requirements", "parent_id": None },
        { "id": "lvl_sys", "name": "System", "description": "System requirements", "parent_id": "lvl_user" }
    ]
}

print(f"Attempting to create project: {project_name}")
try:
    response = requests.post(url, json=payload)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.text}")
    
    if response.status_code == 200:
        print("SUCCESS: Project created successfully.")
    else:
        print("FAILURE: Project creation failed.")
except Exception as e:
    print(f"Error: {e}")
