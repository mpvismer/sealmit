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

const GenericArtifactView = () => {
    const { projectName, viewId } = useParams();
    const { config, artifacts, refreshProject } = useProject();
    const [showModal, setShowModal] = useState(false);
    const [editingArtifact, setEditingArtifact] = useState(null);

    const navItem = findNavItem(config.project_navigation, viewId);

    if (!navItem) return <div>View not found</div>;


    const definition = config.definitions[navItem.type];

    // Filter artifacts matching this type
    const relevantArtifacts = Object.values(artifacts).filter(
        a => a.type === navItem.type
    );

    if (!definition) return <div>Definition not found for type: {navItem.type}</div>;

    const fields = definition.fields || {};
    // Determine columns from definition fields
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
            const url = editingArtifact
                ? `/api/artifacts/${projectName}/artifacts/${editingArtifact.id}`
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
                            <tr key={art.id}>
                                {columns.map(col => {
                                    const val = art[col.key] || (art.attributes && art.attributes[col.key]);

                                    let displayVal = val;
                                    if (col.type === 'trace' && val) {
                                        // Resolve trace ID to Title
                                        const linkedArt = artifacts[val];
                                        displayVal = linkedArt ? `${linkedArt.id}: ${linkedArt.title}` : val;
                                    }

                                    return (
                                        <td key={col.key}>{displayVal}</td>
                                    );
                                })}
                                <td>
                                    <button className="btn btn-secondary" onClick={() => handleEdit(art)} style={{ marginRight: '4px' }}>Edit</button>
                                    <button className="btn btn-danger" onClick={() => handleDelete(art.id)}>Delete</button>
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
                        const titleField = art.title || (art.attributes && art.attributes.title);
                        const descriptionField = art.description || (art.attributes && art.attributes.description);
                        const headerText = `${art.id ? art.id + ' ' : ''}${titleField || descriptionField || ''}`;
                        const isDescriptionUsedInHeader = !titleField && descriptionField;

                        return (
                            <div key={art.id} className="artifact-card">
                                <div className="card-actions-column">
                                    <button className="btn-icon" onClick={() => handleEdit(art)} title="Edit">✏️</button>
                                    <button className="btn-icon btn-danger-icon" onClick={() => handleDelete(art.id)} title="Delete">🗑️</button>
                                </div>
                                <div className="card-content">
                                    <div className="card-header-line">
                                        {art.id && <span className="card-id">{art.id}</span>}
                                        <span>{titleField || descriptionField || ''}</span>
                                    </div>
                                    <div className="card-body">
                                        {Object.entries(definition.fields).map(([key, fieldDef]) => {
                                            if (key === 'id' || key === 'title') return null; // Already shown in header
                                            if (key === 'description' && isDescriptionUsedInHeader) return null; // Used in header

                                            const val = art[key] || (art.attributes && art.attributes[key]);
                                            if (!val) return null;

                                            let displayVal = val;
                                            if (fieldDef.type === 'trace_outgoing' || fieldDef.type === 'trace_incoming') {
                                                const ids = Array.isArray(val) ? val : [val];
                                                displayVal = ids.length + ' linked';
                                            } else if (fieldDef.type === 'trace') {
                                                const linkedArt = artifacts[val];
                                                displayVal = linkedArt ? `${linkedArt.id}: ${linkedArt.title}` : val;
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
                    type={navItem.type}
                    initialData={editingArtifact}
                    onSave={handleSave}
                    onCancel={() => setShowModal(false)}
                />
            )}
        </div>
    );
};

export default GenericArtifactView;
