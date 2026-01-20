import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useProject } from '../../contexts/ProjectContext';
import GenericFormModal from './GenericFormModal';
import './GenericArtifactView.css';

// Helper to find navigation item by ID recursively
const findNavItem = (items, targetId) => {
    if (items[targetId]) return items[targetId];
    for (const key in items) {
        if (items[key].children) {
            const found = findNavItem(items[key].children, targetId);
            if (found) return found;
        }
    }
    return null;
};

// Deep merge field definitions (base + overrides)
const deepMergeFields = (baseFields, overrideFields) => {
    const merged = {};
    // Copy base fields
    for (const [key, baseAttribs] of Object.entries(baseFields || {})) {
        if (overrideFields?.[key]) {
            // If override explicitly sets type to null, it means "remove this field"
            if (overrideFields[key].type === null) {
                continue;
            }
            // Merge individual field attributes
            merged[key] = { ...baseAttribs, ...overrideFields[key] };
        } else {
            merged[key] = { ...baseAttribs };
        }
    }
    // Add any new fields from overrides not in base
    for (const [key, overrideAttribs] of Object.entries(overrideFields || {})) {
        if (!merged[key]) {
            // Don't add if type is null
            if (overrideAttribs.type === null) {
                continue;
            }
            merged[key] = { ...overrideAttribs };
        }
    }
    return merged;
};

// Resolve complete type definition by merging base + nav item overrides
const resolveTypeDefinition = (navItemKey, navItem, definitions) => {
    if (!navItem) return null;

    const baseTypeKey = navItem.type;
    if (!baseTypeKey || baseTypeKey === 'group') return null;

    const baseDef = definitions[baseTypeKey];
    if (!baseDef) return null;

    // Merge base definition with nav item overrides
    const mergedDef = { ...baseDef };
    mergedDef.fields = deepMergeFields(baseDef.fields, navItem.fields);

    // Copy other nav item properties (title, primary, etc.)
    if (navItem.title) mergedDef.title = navItem.title;
    if (navItem.primary) mergedDef.primary = navItem.primary;

    return mergedDef;
};

const GenericArtifactView = () => {
    const { projectName, viewId } = useParams();
    const { config, artifacts, refreshProject } = useProject();
    const [showModal, setShowModal] = useState(false);
    const [editingArtifact, setEditingArtifact] = useState(null);
    const [incomingTracesFor, setIncomingTracesFor] = useState(null); // artifact ID to show incoming traces for

    // Find all incoming traces for a given artifact ID
    const findIncomingTraces = (targetId) => {
        const incoming = [];
        // Scan all artifacts for trace_outgoing fields that point to targetId
        Object.entries(artifacts).forEach(([typeKey, typeArtifacts]) => {
            // Resolve definition for this typeKey (could be a nav item key or a base def key)
            let typeDef = config.definitions[typeKey];
            if (!typeDef) {
                // Try to find in navigation to get overrides/base type
                const navItem = findNavItem(config.project_navigation, typeKey);
                if (navItem) {
                    typeDef = resolveTypeDefinition(typeKey, navItem, config.definitions);
                }
            }

            if (!typeDef?.fields) return;

            Object.values(typeArtifacts).forEach(art => {
                Object.entries(typeDef.fields).forEach(([fieldKey, fieldDef]) => {
                    if (fieldDef.type === 'trace_outgoing') {
                        const val = art.fields?.[fieldKey];
                        const ids = Array.isArray(val) ? val : (val ? [val] : []);
                        if (ids.includes(targetId)) {
                            incoming.push({
                                sourceId: art.fields?.id,
                                sourceTitle: art.fields?.title || art.fields?.description || art.fields?.id,
                                sourceType: art.type || typeKey,
                                edgeType: fieldDef.edge_type,
                                fieldTitle: fieldDef.title || fieldKey
                            });
                        }
                    }
                });
            });
        });
        return incoming;
    };

    const navItem = findNavItem(config.project_navigation, viewId);

    if (!navItem) return <div>View not found</div>;

    // Resolve definition by merging base type with nav item overrides
    const definition = resolveTypeDefinition(viewId, navItem, config.definitions);

    // Use viewId as the actual artifact type (instance key like 'user_needs')
    const artifactType = viewId;

    // Get artifacts for this type directly from nested dict
    const typeArtifacts = artifacts[artifactType] || {};
    const relevantArtifacts = Object.values(typeArtifacts);

    if (!definition) return <div>Definition not found for type: {navItem.type}</div>;

    const fields = definition.fields || {};
    // Determine columns from definition fields
    const columns = Object.entries(fields)
        .filter(([_, fieldDef]) => fieldDef.type !== 'multiline_text') // Only exclude multiline
        .map(([key, fieldDef]) => ({
            key,
            label: fieldDef.title || key,
            prefix: fieldDef.prefix,
            type: fieldDef.type
        }));

    if (!columns.find(c => c.key === 'id')) columns.unshift({ key: 'id', label: 'ID' });
    if (!columns.find(c => c.key === 'title')) columns.splice(1, 0, { key: 'title', label: 'Title' });

    const handleCreate = () => {
        setEditingArtifact(null);
        setShowModal(true);
    };

    const handleEdit = (artifact) => {
        setEditingArtifact(artifact);
        setShowModal(true);
    };

    const handleDelete = async (artifactId) => {
        if (!window.confirm('Are you sure you want to delete this artifact?')) return;
        try {
            const res = await fetch(`/api/artifacts/${projectName}/artifacts/${artifactId}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                refreshProject();
            } else {
                console.error('Failed to delete');
            }
        } catch (error) {
            console.error('Error deleting:', error);
        }
    };

    const handleSave = async (artifact) => {
        try {
            const artifactId = editingArtifact?.fields?.id;
            const url = editingArtifact
                ? `/api/artifacts/${projectName}/artifacts/${artifactId}`
                : `/api/artifacts/${projectName}/artifacts`;

            const method = editingArtifact ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(artifact)
            });

            if (res.ok) {
                setShowModal(false);
                refreshProject();
            } else {
                const err = await res.json();
                alert(`Error: ${err.detail}`);
            }
        } catch (error) {
            console.error('Error saving:', error);
        }
    };

    return (
        <div className="generic-view">
            <header className="view-header">
                <button className="btn btn-primary" onClick={handleCreate} title={`Create New ${definition.title || 'Artifact'}`}> + </button>
                <h1>{navItem.title}</h1>
            </header>



            {/* Conditional Rendering: Table vs List */}
            {navItem.view === 'table' ? (
                <table className="artifact-table">
                    <thead>
                        <tr>
                            {columns.map(col => (
                                <th key={col.key}>{col.label}</th>
                            ))}
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {relevantArtifacts.map(art => (
                            <tr key={art.fields?.id}>
                                {columns.map(col => {
                                    const val = art.fields?.[col.key];

                                    let displayVal = val;
                                    if ((col.type === 'trace_outgoing' || col.type === 'trace_incoming') && val) {
                                        // Resolve trace ID(s) to display
                                        const ids = Array.isArray(val) ? val : [val];
                                        const linked = ids.map(id => {
                                            const linkedArt = artifacts[id];
                                            return linkedArt ? (linkedArt.fields?.id || id) : id;
                                        });
                                        displayVal = linked.join(', ');
                                    }

                                    return (
                                        <td key={col.key}>{displayVal}</td>
                                    );
                                })}
                                <td>
                                    <button className="btn btn-secondary" onClick={() => handleEdit(art)} style={{ marginRight: '4px' }}>Edit</button>
                                    <button className="btn btn-danger" onClick={() => handleDelete(art.fields?.id)}>Delete</button>
                                </td>
                            </tr>
                        ))}
                        {relevantArtifacts.length === 0 && (
                            <tr>
                                <td colSpan={columns.length + 1} className="empty-state">
                                    No artifacts found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            ) : (
                <div className="artifact-list">
                    {relevantArtifacts.map(art => {
                        const artId = art.fields?.id;
                        const titleField = art.fields?.title;
                        const descriptionField = art.fields?.description;
                        const isDescriptionUsedInHeader = !titleField && descriptionField;

                        return (
                            <div key={artId} className="artifact-card">
                                <div className="card-actions-column">
                                    <button className="btn-icon" onClick={() => handleEdit(art)} title="Edit">✏️</button>
                                    <button className="btn-icon btn-danger-icon" onClick={() => handleDelete(artId)} title="Delete">🗑️</button>
                                    <button
                                        className="btn-icon"
                                        onClick={() => setIncomingTracesFor(incomingTracesFor === artId ? null : artId)}
                                        title="View Incoming Traces"
                                    >🔗</button>
                                    {incomingTracesFor === artId && (
                                        <div className="incoming-traces-popup">
                                            <div className="popup-header">
                                                <span>Incoming Traces</span>
                                                <button onClick={() => setIncomingTracesFor(null)}>×</button>
                                            </div>
                                            <div className="popup-content">
                                                {(() => {
                                                    const traces = findIncomingTraces(artId);
                                                    if (traces.length === 0) {
                                                        return <div className="empty-traces">No incoming traces</div>;
                                                    }
                                                    return traces.map((t, i) => (
                                                        <div key={i} className="trace-item">
                                                            <span className="trace-source">{t.sourceId}</span>
                                                            <span className="trace-title">{t.sourceTitle}</span>
                                                            <span className="trace-edge">{t.edgeType}</span>
                                                        </div>
                                                    ));
                                                })()}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="card-content">
                                    <div className="card-header-line">
                                        {artId && <span className="card-id">{artId}</span>}
                                        <span>{titleField || descriptionField || ''}</span>
                                    </div>
                                    <div className="card-body">
                                        {Object.entries(definition.fields).map(([key, fieldDef]) => {
                                            if (key === 'id' || key === 'title') return null; // Already shown in header
                                            if (key === 'description' && isDescriptionUsedInHeader) return null; // Used in header

                                            const val = art.fields?.[key];
                                            if (!val) return null;

                                            let displayVal = val;
                                            if (fieldDef.type === 'trace_outgoing' || fieldDef.type === 'trace_incoming') {
                                                const ids = Array.isArray(val) ? val : [val];
                                                displayVal = ids.length + ' linked';
                                            }

                                            return (
                                                <div key={key} className="card-field">
                                                    <span className="field-label">{fieldDef.title || key}:</span>
                                                    <span className="field-value">{displayVal}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    {relevantArtifacts.length === 0 && (
                        <div className="empty-state">No artifacts found.</div>
                    )}
                </div>
            )}

            {showModal && (
                <GenericFormModal
                    definition={definition}
                    type={artifactType}
                    initialData={editingArtifact}
                    onSave={handleSave}
                    onCancel={() => setShowModal(false)}
                />
            )}
        </div>
    );
};

export default GenericArtifactView;
