import React, { useState } from 'react';

function TraceabilitySection({ projectName, sourceArtifactId, sourceId, artifacts, onTraceAdded, linkTypes, targetTypes }) {
    const effectiveSourceId = sourceId || sourceArtifactId;
    const [targetId, setTargetId] = useState('');
    const [linkType, setLinkType] = useState(linkTypes ? linkTypes[0].toLowerCase() : 'mitigates');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Group artifacts by type for the dropdown
    const getGroupedArtifacts = () => {
        const grouped = {};
        Object.values(artifacts).forEach(a => {
            if (a.id === effectiveSourceId) return; // Don't link to self
            if (targetTypes && !targetTypes.includes(a.type)) return; // Filter by targetTypes if provided
            if (!grouped[a.type]) grouped[a.type] = [];
            grouped[a.type].push(a);
        });
        return grouped;
    };

    const handleAddTrace = async (e) => {
        e.preventDefault();
        setError(null);
        if (!targetId) return;

        setLoading(true);
        try {
            const res = await fetch(`/api/artifacts/${projectName}/traces`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source_id: effectiveSourceId,
                    target_id: targetId,
                    type: linkType
                })
            });

            if (res.ok) {
                setTargetId('');
                if (onTraceAdded) onTraceAdded();
            } else {
                const data = await res.json();
                setError(data.detail || 'Failed to add trace');
            }
        } catch (err) {
            console.error('Error adding trace:', err);
            setError('Failed to add trace');
        } finally {
            setLoading(false);
        }
    };

    // Filter traces relevant to this artifact
    // Note: We need a way to know existing traces. 
    // Usually, the parent component fetches fresh data, or we fetch traces here.
    // However, the backend `artifacts` might not include traces linked TO them unless we augment it.
    // For now, let's assume the parent refreshes the project data which includes traces?
    // Wait, the `artifacts` prop is just the map of artifacts. The `traces` are usually separate in the project state.
    // I need to check how traces are stored in the frontend state.
    // In `RiskView.jsx` or `RequirementsView.jsx`, we saw `artifacts` being fetched.
    // Let's look at `RequirementsView.jsx` fetch again.
    // It fetches `/api/projects/${projectName}`.
    // I need to verify if that endpoint returns `traces`.

    // Assuming we might need to fetch traces or pass them in.
    // For MVP, I will just emit `onTraceAdded` and let parent refresh. 
    // But to DISPLAY them, I need the list.
    // I'll add a `traces` prop.

    return (
        <div className="traceability-section">
            <h4>Traceability</h4>

            <form onSubmit={handleAddTrace} className="trace-form">
                <div className="form-group">
                    <select
                        value={targetId}
                        onChange={e => setTargetId(e.target.value)}
                        required
                        style={{ maxWidth: '200px' }}
                    >
                        <option value="">Select Target...</option>
                        {Object.entries(getGroupedArtifacts()).map(([type, items]) => (
                            <optgroup key={type} label={type.replace('_', ' ').toUpperCase()}>
                                {items.map(a => (
                                    <option key={a.id} value={a.id}>
                                        {a.id.substring(0, 6)}: {a.title.substring(0, 30)}...
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </div>
                <div className="form-group">
                    <select
                        value={linkType}
                        onChange={e => setLinkType(e.target.value)}
                    >
                        {(linkTypes || ['mitigates', 'causes', 'verifies', 'satisfies', 'derives', 'executes']).map(type => (
                            <option key={type} value={type.toLowerCase()}>
                                {type.charAt(0).toUpperCase() + type.slice(1)}
                            </option>
                        ))}
                    </select>
                </div>
                <button type="submit" disabled={loading} className="add-btn-small">
                    {loading ? 'Adding...' : 'Add Link'}
                </button>
            </form>
            {error && <div className="error-text">{error}</div>}
        </div>
    );
}

export default TraceabilitySection;
