import React, { useState, useRef, useEffect } from 'react';
import './TracePicker.css';

/**
 * TracePicker Component
 * 
 * @param {Object} props
 * @param {Object} props.artifacts - Map of all artifacts in the project (id -> artifact)
 * @param {string[]} props.selectedIds - List of currently selected artifact IDs
 * @param {function} props.onAdd - Callback (id) when an artifact is selected
 * @param {function} props.onRemove - Callback (id) when an artifact is removed
 * @param {string[]} props.allowedTypes - Optional list of artifact types to show (e.g. ['requirement', 'risk_hazard'])
 * @param {string} props.label - Label for the picker (default: "Linked Artifacts")
 * @param {string} props.placeholder - Placeholder for search (default: "Search artifacts...")
 */
function TracePicker({
    artifacts,
    selectedIds = [],
    onAdd,
    onRemove,
    allowedTypes,
    label = "Linked Artifacts",
    placeholder = "Search artifacts..."
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const containerRef = useRef(null);

    // Close popup on click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const getArtifactTypeLabel = (type) => {
        if (!type) return '??';
        return type.replace('risk_', '').replace('verification_', '').substring(0, 4);
    };

    const sortedArtifacts = Object.values(artifacts || {})
        .filter(a => !allowedTypes || allowedTypes.includes(a.type))
        .filter(a => !selectedIds.includes(a.id))
        .filter(a => {
            const search = searchTerm.toLowerCase();
            return (
                a.title.toLowerCase().includes(search) ||
                (a.id && a.id.toLowerCase().includes(search)) ||
                (a.description && a.description.toLowerCase().includes(search))
            );
        })
        .slice(0, 20); // Limit results

    return (
        <div className="trace-picker" ref={containerRef}>
            <div className="trace-header">
                <label>{label}</label>
                <button type="button" className="add-trace-btn" onClick={() => setIsOpen(!isOpen)}>
                    + Add Link
                </button>
            </div>

            <div className="selected-traces">
                {selectedIds.length === 0 && (
                    <span className="empty-traces">No links selected</span>
                )}
                {selectedIds.map(id => {
                    const artifact = artifacts[id];
                    if (!artifact) return null;
                    return (
                        <div key={id} className="trace-chip">
                            <span className="trace-type">{getArtifactTypeLabel(artifact.type)}</span>
                            <span className="trace-title" title={artifact.title}>{artifact.title}</span>
                            <button type="button" className="remove-trace" onClick={() => onRemove(id)}>×</button>
                        </div>
                    );
                })}
            </div>

            {isOpen && (
                <div className="trace-popup">
                    <div className="trace-search">
                        <input
                            autoFocus
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder={placeholder}
                        />
                    </div>
                    <div className="trace-options">
                        {sortedArtifacts.length === 0 ? (
                            <div className="no-options">No matching artifacts found</div>
                        ) : (
                            sortedArtifacts.map(a => (
                                <div key={a.id} className="trace-option" onClick={() => {
                                    onAdd(a.id);
                                    setSearchTerm('');
                                    // Keep open for multiple selection? Or close?
                                    // Let's keep open for easier multi-select, user clicks outside to close
                                }}>
                                    <span className="trace-type">{getArtifactTypeLabel(a.type)}</span>
                                    <div className="option-details">
                                        <div className="option-title">{a.title}</div>
                                        <span className="option-id">{a.id.substring(0, 8)}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default TracePicker;
