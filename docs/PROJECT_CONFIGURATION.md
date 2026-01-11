# Project Configuration Documentation

The `project.json` file (internally managed as `sample_sealm.json` for templates) is the central nervous system of a SEALMit project. It defines the data model, user interface structure, and traceability rules.

## 1. Structure Overview

The configuration file consists of four main sections:

```json
{
  "definitions": { ... },
  "trace_types": { ... },
  "project_navigation": { ... },
  "settings": { ... }
}
```

## 2. Definitions (`definitions`)

This section defines the types of artifacts available in the project. Each key acts as the internal type identifier (e.g., `requirement_user`, `risk_record_def`).

### An Artifact Definition

| Property | Type | Description |
| :--- | :--- | :--- |
| `type` | String | Must be `type_definition`. |
| `title` | String | The human-readable name of the artifact (e.g., "User Requirement"). |
| `fields` | Object | Dictionary of field definitions. |

### Field Types

Fields define the data structure of an artifact.

| Field Type | key | Properties | Description |
| :--- | :--- | :--- | :--- |
| **Unique ID** | `unique` | `prefix` | Auto-generated ID with the given prefix (e.g., `REQ-001`). Only one allowed per artifact. |
| **Text** | `text` | - | Single-line text input. |
| **Multiline** | `multiline_text` | - | Multi-line text area (e.g., description). |
| **Select** | `select` | `options` (Array) | Dropdown menu with predefined options. |
| **Trace Outgoing** | `trace_outgoing` | `target`, `edge_type` | Creates a link to another artifact. |
| **Trace Incoming** | `trace_incoming` | `source`, `edge_type` | Displays links from other artifacts. |

#### Example
```json
"requirement_user": {
    "type": "type_definition",
    "title": "User Requirement",
    "fields": {
        "id": { "type": "unique", "title": "ID", "prefix": "REQ" },
        "title": { "type": "text", "title": "Title" },
        "description": { "type": "multiline_text", "title": "Description" },
        "parent_req": {
            "type": "trace_outgoing",
            "title": "Parent Requirement",
            "target": "requirement_system",
            "edge_type": "satisfies"
        },
        "child_reqs": {
            "type": "trace_incoming",
            "title": "Children",
            "source": "requirement_system",
            "edge_type": "satisfies"
        },
        "status": { 
            "type": "select", 
            "title": "Status", 
            "options": ["Draft", "Approved"] 
        }
    }
}
```

## 3. Trace Links (`trace_outgoing` / `trace_incoming`)

Relationships are now directly defined within the artifact's fields, removing the need for a separate `trace_types` section.

### Trace Outgoing (`trace_outgoing`)

Defines a link that originates from this artifact pointing to another.

| Property | Description |
| :--- | :--- |
| `type` | Must be `trace_outgoing`. |
| `target` | The artifact type this field points to. |
| `edge_type` | A unique string identifier for this relationship (e.g., `mitigates`, `satisfies`). This MUST match the `edge_type` in the corresponding incoming field. |

### Trace Incoming (`trace_incoming`)

Defines a read-only list of artifacts that point *to* this artifact.

| Property | Description |
| :--- | :--- |
| `type` | Must be `trace_incoming`. |
| `source` | The artifact type where the link originates. |
| `edge_type` | Must match the `edge_type` of the outgoing field in the source artifact. |


## 4. Project Navigation (`project_navigation`)

Defines the sidebar menu structure and how artifacts are viewed.

| Property | Value | Description |
| :--- | :--- | :--- |
| `type` | `group` OR [ArtifactType] | `group` creates a folder. An Artifact Type ID displays a list of those artifacts. |
| `title` | String | Label in the specific navigation menu. |
| `children` | Object | (If `type` is `group`) Nested navigation items. |
| `view` | `list` (default) or `table` | Optional. Specifies the visualization mode. |

#### Example
```json
"requirements": {
    "type": "group",
    "title": "Requirements",
    "children": {
        "user_reqs": {
            "type": "requirement_user",
            "title": "User Needs"
        }
    }
}
```

## 5. Settings (`settings`)

Global behavior configuration.

| Setting | Type | Description |
| :--- | :--- | :--- |
| `enforce_single_parent` | Boolean | If true, artifacts can only have one outgoing trace of a specific type. |
| `prevent_orphans_at_lower_levels` | Boolean | If true, validation warns about artifacts missing parents. |

## 6. Project Templates

A project template is simply a JSON file (matching the structure of `project.json`) located in the `project_templates/` directory.

When creating a new project using a template:
1. The `definitions`, `trace_types` (if present, though now deprecated favor of fields), `project_navigation`, and `settings` are copied from the template.
2. The user can override these settings via the Create Project API if needed.
3. Common templates (e.g., "Medical Device", "Aerospace") can be pre-configured with industry-standard artifact types and traceability rules.
