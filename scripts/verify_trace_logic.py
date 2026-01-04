
import os
import requests
import json
import logging
import time

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

API_URL = "http://localhost:8000/api"
PROJECT_NAME = "trace_refactor_test"

def setup_test_project():
    """Create a new project with the new trace configuration."""
    logger.info(f"Creating project '{PROJECT_NAME}'...")
    
    config = {
        "name": PROJECT_NAME,
        "definitions": {
            "req_type_A": {
                "type": "req_type_A",
                "prefix": "REQA",
                "title": "Requirement Type A",
                "fields": {
                    "text_field": {"type": "text", "title": "Some Text"},
                    "trace_to_B": {
                        "type": "trace_outgoing", 
                        "title": "Link to B",
                        "target": "req_type_B",
                        "edge_type": "A_to_B"
                    }
                }
            },
            "req_type_B": {
                "type": "req_type_B",
                "prefix": "REQB",
                "title": "Requirement Type B",
                "fields": {
                    "trace_from_A": {
                        "type": "trace_incoming",
                        "title": "Linked from A",
                        "source": "req_type_A",
                        "edge_type": "A_to_B"
                    }
                }
            }
        },
        "project_navigation": {
            "menu": [
                {"label": "Type A", "target_type": "req_type_A"},
                {"label": "Type B", "target_type": "req_type_B"}
            ]
        },
        "settings": {}
    }
    
    # Check if exists and maybe delete/recreate? API doesn't support DELETE project yet.
    # We'll just assume it's created or we create it.
    try:
        requests.post(f"{API_URL}/projects/", json=config)
    except Exception as e:
        logger.warning(f"Project creation might have failed (or existed): {e}")

def create_artifact(type_name, title, attributes={}):
    """Helper to create artifact."""
    payload = {
        "type": type_name,
        "title": title,
        "attributes": attributes
    }
    response = requests.post(f"{API_URL}/artifacts/{PROJECT_NAME}/artifacts", json=payload)
    if response.status_code != 200:
        logger.error(f"Failed to create artifact {type_name}: {response.text}")
        response.raise_for_status()
    return response.json()

def update_artifact(artifact_id, type_name, title, attributes):
    """Helper to update artifact."""
    payload = {
        "id": artifact_id,
        "type": type_name,
        "title": title,
        "attributes": attributes
    }
    response = requests.put(f"{API_URL}/artifacts/{PROJECT_NAME}/artifacts/{artifact_id}", json=payload)
    if response.status_code != 200:
        logger.error(f"Failed to update artifact {artifact_id}: {response.text}")
        response.raise_for_status()
    return response.json()

def verify_traces(expected_count, edge_type, source_id=None, target_id=None):
    """Verify traces in project state."""
    response = requests.get(f"{API_URL}/projects/{PROJECT_NAME}")
    response.raise_for_status()
    state = response.json()
    traces = state.get("traces", [])
    
    matching = [t for t in traces if t["type"] == edge_type]
    
    if source_id:
        matching = [t for t in matching if t["source_id"] == source_id]
    if target_id:
        matching = [t for t in matching if t["target_id"] == target_id]
        
    logger.info(f"Found {len(matching)} traces matching type={edge_type} src={source_id} tgt={target_id}. Expected {expected_count}.")
    
    if len(matching) != expected_count:
        logger.error(f"Trace mismatch! Traces found: {json.dumps(matching, indent=2)}")
        return False
    return True

def main():
    logger.info("Starting Trace Logic Verification...")
    
    # 1. Setup Project
    setup_test_project()
    time.sleep(1) # Wait for FS
    
    # 2. Create Artifact B (Target)
    logger.info("Creating Artifact B...")
    art_b = create_artifact("req_type_B", "Target Requirement")
    id_b = art_b["id"]
    logger.info(f"Artifact B Created: {id_b}")
    
    # 3. Create Artifact A with Outgoing Trace to B
    logger.info("Creating Artifact A with trace to B...")
    art_a = create_artifact("req_type_A", "Source Requirement", {"trace_to_B": [id_b]})
    id_a = art_a["id"]
    logger.info(f"Artifact A Created: {id_a}")
    
    # 4. Verify Trace Creation
    if verify_traces(1, "A_to_B", source_id=id_a, target_id=id_b):
        logger.info("PASS: Trace created successfully via trace_outgoing.")
    else:
        logger.error("FAIL: Trace creation failed.")
        exit(1)
        
    # 5. Create Artifact C (Another Target)
    logger.info("Creating Artifact C (Type B)...")
    art_c = create_artifact("req_type_B", "Target Requirement C")
    id_c = art_c["id"]
    
    # 6. Update Artifact A to point to B AND C
    logger.info("Updating Artifact A to point to B and C...")
    update_artifact(id_a, "req_type_A", "Source Requirement Updated", {"trace_to_B": [id_b, id_c]})
    
    # 7. Verify Trace Update (Should have 2 traces)
    if verify_traces(1, "A_to_B", source_id=id_a, target_id=id_b) and verify_traces(1, "A_to_B", source_id=id_a, target_id=id_c):
         logger.info("PASS: Trace updated successfully (added C, kept B).")
    else:
         logger.error("FAIL: Trace update failed.")
         exit(1)
         
    # 8. Update Artifact A to point ONLY to C (Remove B)
    logger.info("Updating Artifact A to remove B, keep C...")
    update_artifact(id_a, "req_type_A", "Source Requirement Updated 2", {"trace_to_B": [id_c]})
    
    # 9. Verify Trace Removal
    if verify_traces(0, "A_to_B", source_id=id_a, target_id=id_b) and verify_traces(1, "A_to_B", source_id=id_a, target_id=id_c):
         logger.info("PASS: Trace removal successful.")
    else:
         logger.error("FAIL: Trace removal failed.")
         exit(1)

    # 10. Test trace_incoming logic (Adding source via target)
    logger.info("Testing trace_incoming: Updating B to link FROM A...")
    # Typically trace_incoming creates Trace(source=val, target=self).
    # If we update B and set `trace_from_A` = [id_a], we create Trace(A -> B)
    
    update_artifact(id_b, "req_type_B", "Target B Updated", {"trace_from_A": [id_a]})
    
    if verify_traces(1, "A_to_B", source_id=id_a, target_id=id_b):
        logger.info("PASS: Trace created via trace_incoming successfully.")
    else:
        logger.error("FAIL: trace_incoming failed.")
        exit(1)

    logger.info("ALL TESTS PASSED.")

if __name__ == "__main__":
    main()
