# Project Configuration Documentation

The `project.json` file (internally managed as `sample_sealm.json` for templates) is the central nervous system of a SEALMit project. It defines the data model, user interface structure, and traceability rules.

## 1. Structure Overview

The configuration file consists of three main sections:

```json
{
  "definitions": { ... },
  "trace_types": { ... },
  "project_navigation": { ... }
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
| **Trace Outgoing** | `trace_outgoing` | `target`, `edge_type`, `style`, `many` | Creates a link to another artifact. |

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
        "status": { 
            "type": "select", 
            "title": "Status", 
            "options": ["Draft", "Approved"] 
        }
    }
}
```

## 2.2 Overriding Fields

When defining a navigation item that extends a base type (e.g., `user_needs` extends `requirement_base`), you can override specific field attributes.

**To remove a field** that exists in the base type, set its `type` to `null` in the override.

```json
"fields": {
    "id": { "prefix": "USR" },     // Updates prefix
    "unwanted_field": { "type": null } // Removes this field
}
```

## 3. Trace Links

Relationships are defined using `trace_outgoing` fields within artifact definitions.

### Trace Outgoing (`trace_outgoing`)

Defines a link that originates from this artifact pointing to another.

| Property | Type | Description |
| :--- | :--- | :--- |
| `type` | String | Must be `trace_outgoing`. |
| `target` | String or Array | The artifact type(s) this field points to. |
| `edge_type` | String | A unique string identifier for this relationship (e.g., `mitigates`, `satisfies`). |
| `style` | String | Optional. UI control style: `"picker"` (popup with search) or `"list"` (default, multi-select dropdown). |
| `many` | Boolean | Optional. `true` (default) allows multiple selections, `false` restricts to single selection. |

#### Picker Style Example
```json
"parents": {
    "type": "trace_outgoing",
    "title": "Parents",
    "target": "requirement_base",
    "edge_type": "satisfies",
    "style": "picker",
    "many": true
}
```

### Viewing Incoming Traces

Incoming traces (artifacts that link TO this artifact) are not defined in the configuration. Instead, they are viewed via the **🔗 button** in each artifact card's action column. This button opens a popup showing all artifacts that have `trace_outgoing` links pointing to the current artifact.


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

## 5. Project Templates

A project template is simply a JSON file (matching the structure of `project.json`) located in the `project_templates/` directory.

When creating a new project using a template:
1. The `definitions`, `trace_types` (if present, though deprecated in favor of fields), and `project_navigation` are copied from the template.
2. Common templates (e.g., "Medical Device", "Aerospace") can be pre-configured with industry-standard artifact types and traceability rules.

