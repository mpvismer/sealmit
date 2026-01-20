def test_create_requirement(client):
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement": {
                    "fields": {"id": {"unique": True}, "title": {}, "level": {}}
                }
            },
        },
    )

    req = {
        "type": "requirement",
        "fields": {"id": "REQ-1", "title": "Login", "level": "User"},
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=req)
    assert response.status_code == 200
    data = response.json()
    assert data["fields"]["title"] == "Login"
    assert data["type"] == "requirement"
    assert data["fields"]["level"] == "User"


def test_create_requirement_with_notes(client):
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement": {
                    "fields": {
                        "id": {"unique": True},
                        "title": {},
                        "description": {},
                        "level": {},
                        "justification": {"optional": True},
                    }
                }
            },
        },
    )

    req = {
        "type": "requirement",
        "fields": {
            "id": "REQ-1",
            "title": "Notes Req",
            "description": "These are my notes",
            "level": "User",
            "justification": "Because I said so",
        },
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=req)
    assert response.status_code == 200
    data = response.json()
    assert data["fields"]["title"] == "Notes Req"
    assert data["fields"]["description"] == "These are my notes"
    assert data["fields"]["justification"] == "Because I said so"


def test_create_risk_hazard(client):
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "risk_hazard": {
                    "fields": {"id": {"unique": True}, "title": {}, "severity": {}}
                }
            },
        },
    )

    hazard = {
        "type": "risk_hazard",
        "fields": {"id": "HAZ-1", "title": "Fire", "severity": "High"},
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=hazard)
    assert response.status_code == 200
    data = response.json()
    assert data["fields"]["title"] == "Fire"
    assert data["fields"]["severity"] == "High"
    assert data["type"] == "risk_hazard"


def test_create_trace(client):
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement": {
                    "fields": {"id": {"unique": True}, "title": {}, "level": {}}
                },
                "verification_activity": {
                    "fields": {"id": {"unique": True}, "title": {}, "method": {}}
                },
            },
        },
    )

    # Create requirement
    req_resp = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={
            "type": "requirement",
            "fields": {"id": "REQ-1", "title": "Req1", "level": "User"},
        },
    )
    assert req_resp.status_code == 200, req_resp.text
    req = req_resp.json()

    # Create verification
    ver_resp = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={
            "type": "verification_activity",
            "fields": {"id": "VER-1", "title": "Test1", "method": "test"},
        },
    )
    assert ver_resp.status_code == 200, ver_resp.text
    ver = ver_resp.json()

    # Create trace
    trace = {
        "source_id": ver["fields"]["id"],
        "target_id": req["fields"]["id"],
        "type": "verifies",
    }
    response = client.post("/api/artifacts/TestProject/traces", json=trace)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["source_id"] == ver["fields"]["id"]
    assert data["target_id"] == req["fields"]["id"]
    assert data["type"] == "verifies"


def test_commit_changes(client):
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {"requirement": {"fields": {"id": {"unique": True}}}},
        },
    )

    response = client.post(
        "/api/artifacts/TestProject/commit", json={"message": "Initial commit"}
    )
    assert response.status_code == 200


# ============== Type Inheritance Tests ==============


def test_type_inheritance_with_field_override(client):
    """Test that navigation items correctly inherit from base types and apply field overrides."""
    # Create project with base type and navigation item that overrides it
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement_base": {
                    "type": "type_definition",
                    "fields": {
                        "id": {"unique": True, "title": "ID", "prefix": "REQ"},
                        "title": {"type": "text", "title": "Title"},
                        "description": {
                            "type": "multiline_text",
                            "title": "Description",
                        },
                    },
                }
            },
            "project_navigation": {
                "user_needs": {
                    "type": "requirement_base",
                    "title": "User Needs",
                    "fields": {
                        "id": {"prefix": "USR"}  # Override prefix
                    },
                }
            },
        },
    )

    # Create artifact using the navigation item type (not the base type)
    req = {
        "type": "user_needs",
        "fields": {
            "id": "USR-001",
            "title": "User Login",
            "description": "The user shall log in",
        },
    }
    response = client.post("/api/artifacts/TestProject/artifacts", json=req)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["type"] == "user_needs"
    assert data["fields"]["id"] == "USR-001"
    assert data["fields"]["title"] == "User Login"


def test_type_inheritance_unique_constraint(client):
    """Test that unique constraints from base type are enforced on inherited types."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement_base": {"fields": {"id": {"unique": True}, "title": {}}}
            },
            "project_navigation": {"user_needs": {"type": "requirement_base"}},
        },
    )

    # Create first artifact
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={"type": "user_needs", "fields": {"id": "REQ-001", "title": "First"}},
    )
    assert response.status_code == 200

    # Try to create duplicate ID - should fail
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={"type": "user_needs", "fields": {"id": "REQ-001", "title": "Duplicate"}},
    )
    assert response.status_code == 400
    assert (
        "already exists" in response.text.lower()
        or "duplicate" in response.text.lower()
    )


def test_type_inheritance_nested_navigation(client):
    """Test type resolution works for deeply nested navigation items."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement_base": {
                    "fields": {
                        "id": {"unique": True},
                        "title": {},
                        "category": {
                            "type": "select",
                            "options": ["Functional", "Performance"],
                        },
                    }
                }
            },
            "project_navigation": {
                "requirements": {
                    "type": "group",
                    "title": "Requirements",
                    "children": {
                        "system_reqs": {
                            "type": "requirement_base",
                            "title": "System Requirements",
                            "fields": {"id": {"prefix": "SYS"}},
                        }
                    },
                }
            },
        },
    )

    # Create artifact using nested navigation item
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={
            "type": "system_reqs",
            "fields": {
                "id": "SYS-001",
                "title": "System Req",
                "category": "Functional",
            },
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["type"] == "system_reqs"
    assert data["fields"]["category"] == "Functional"


def test_optional_field_can_be_omitted(client):
    """Test that optional fields can be omitted without validation errors."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement": {
                    "fields": {
                        "id": {"unique": True},
                        "title": {},
                        "notes": {"type": "multiline_text", "optional": True},
                    }
                }
            },
        },
    )

    # Create artifact without optional field
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={"type": "requirement", "fields": {"id": "REQ-001", "title": "No Notes"}},
    )
    assert response.status_code == 200
    data = response.json()
    assert "notes" not in data["fields"] or data["fields"].get("notes") is None


def test_select_field_validation(client):
    """Test that select fields only accept defined options."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement": {
                    "fields": {
                        "id": {"unique": True},
                        "priority": {
                            "type": "select",
                            "options": ["High", "Medium", "Low"],
                        },
                    }
                }
            },
        },
    )

    # Valid option should work
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={"type": "requirement", "fields": {"id": "REQ-001", "priority": "High"}},
    )
    assert response.status_code == 200

    # Invalid option should fail
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={
            "type": "requirement",
            "fields": {"id": "REQ-002", "priority": "Critical"},  # Not in options
        },
    )
    assert response.status_code == 400
    assert "invalid" in response.text.lower()


def test_update_artifact_with_type_inheritance(client):
    """Test updating artifacts that use type inheritance."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement_base": {
                    "fields": {
                        "id": {"unique": True},
                        "title": {},
                        "status": {"type": "select", "options": ["Draft", "Approved"]},
                    }
                }
            },
            "project_navigation": {"user_needs": {"type": "requirement_base"}},
        },
    )

    # Create artifact
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={
            "type": "user_needs",
            "fields": {"id": "REQ-001", "title": "Original", "status": "Draft"},
        },
    )
    assert response.status_code == 200

    # Update artifact
    response = client.put(
        "/api/artifacts/TestProject/artifacts/REQ-001",
        json={
            "type": "user_needs",
            "fields": {"id": "REQ-001", "title": "Updated", "status": "Approved"},
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["fields"]["title"] == "Updated"
    assert data["fields"]["status"] == "Approved"


def test_delete_artifact_removes_from_correct_type(client):
    """Test that deleting artifacts works with type-organized storage."""
    client.post(
        "/api/projects/",
        json={
            "name": "TestProject",
            "definitions": {
                "requirement": {"fields": {"id": {"unique": True}, "title": {}}},
                "hazard": {"fields": {"id": {"unique": True}, "title": {}}},
            },
        },
    )

    # Create requirement
    client.post(
        "/api/artifacts/TestProject/artifacts",
        json={"type": "requirement", "fields": {"id": "REQ-001", "title": "Req"}},
    )

    # Create hazard with same ID (different type - should work)
    response = client.post(
        "/api/artifacts/TestProject/artifacts",
        json={
            "type": "hazard",
            "fields": {"id": "REQ-001", "title": "Hazard"},  # Same ID, different type
        },
    )
    assert response.status_code == 200

    # Delete requirement
    response = client.delete("/api/artifacts/TestProject/artifacts/REQ-001")
    assert response.status_code == 200


def test_type_inheritance_remove_field_override(client):
    """Test that setting type: null in an override removes the field."""
    # Setup base type with a required field
    client.post(
        "/api/projects/",
        json={
            "name": "TestProjectRem",
            "definitions": {
                "base_req": {
                    "fields": {"id": {"unique": True}, "must_have": {"optional": False}}
                }
            },
            "project_navigation": {
                "derived_rem": {
                    "type": "base_req",
                    "fields": {
                        "must_have": {"type": None}  # Remove required field
                    },
                }
            },
        },
    )

    # Create artifact WITHOUT the 'must_have' field
    # If it wasn't removed, this would fail (missing required field)
    response = client.post(
        "/api/artifacts/TestProjectRem/artifacts",
        json={"type": "derived_rem", "fields": {"id": "TST-001"}},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["type"] == "derived_rem"
    assert "must_have" not in data["fields"]
