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
                <h1>{navItem.title}</h1>
                <button className="create-btn" onClick={handleCreate}>Create New {definition.title || 'Artifact'}</button>
            </header>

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
                                <button className="action-btn" onClick={() => handleEdit(art)}>Edit</button>
                                <button className="delete-btn" onClick={() => handleDelete(art.id)}>Delete</button>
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
