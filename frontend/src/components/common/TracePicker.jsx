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
 * @param {boolean} props.many - Allow multiple selections (default: true). When false, popup closes after selection.
 */
function TracePicker({
    artifacts,
    selectedIds = [],
    onAdd,
    onRemove,
    allowedTypes,
    label = "Linked Artifacts",
    placeholder = "Search artifacts...",
    many = true
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const containerRef = useRef(null);
    const inputRef = useRef(null);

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

    // Handle Escape key to close popup
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && isOpen) {
                setIsOpen(false);
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    // Focus search input when popup opens
    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    // Helper to get artifact display info (supports both flat and fields-based structures)
    const getArtifactInfo = (artifact) => {
        if (!artifact) return { id: '', title: '', description: '', type: '' };

        // New structure: artifact.fields.id, artifact.fields.title
        if (artifact.fields) {
            return {
                id: artifact.fields.id || '',
                title: artifact.fields.title || artifact.fields.description || '',
                description: artifact.fields.description || '',
                type: artifact.type || ''
            };
        }

        // Legacy flat structure
        return {
            id: artifact.id || '',
            title: artifact.title || artifact.description || '',
            description: artifact.description || '',
            type: artifact.type || ''
        };
    };

    const getArtifactTypeLabel = (type) => {
        if (!type) return '??';
        return type.replace('risk_', '').replace('verification_', '').replace('_def', '').substring(0, 4);
    };

    const sortedArtifacts = Object.values(artifacts || {})
        .filter(a => !allowedTypes || allowedTypes.includes(a.type))
        .filter(a => {
            const info = getArtifactInfo(a);
            return !selectedIds.includes(info.id);
        })
        .filter(a => {
            const search = searchTerm.toLowerCase();
            const info = getArtifactInfo(a);
            return (
                info.title.toLowerCase().includes(search) ||
                info.id.toLowerCase().includes(search) ||
                info.description.toLowerCase().includes(search)
            );
        })
        .slice(0, 20); // Limit results

    const handleSelect = (artifactId) => {
        onAdd(artifactId);
        setSearchTerm('');
        // Always close popup after selection - user can reopen to add more
        setIsOpen(false);
    };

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
                    const info = getArtifactInfo(artifact);
                    if (!info.id) return null;
                    return (
                        <div key={id} className="trace-chip">
                            <span className="trace-type">{getArtifactTypeLabel(info.type)}</span>
                            <span className="trace-title" title={info.title}>{info.title || info.id}</span>
                            <button type="button" className="remove-trace" onClick={() => onRemove(id)}>×</button>
                        </div>
                    );
                })}
            </div>

            {isOpen && (
                <div className="trace-popup">
                    <div className="trace-search">
                        <input
                            ref={inputRef}
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder={placeholder}
                        />
                    </div>
                    <div className="trace-options">
                        {sortedArtifacts.length === 0 ? (
                            <div className="no-options">No matching artifacts found</div>
                        ) : (
                            sortedArtifacts.map(a => {
                                const info = getArtifactInfo(a);
                                return (
                                    <div key={info.id} className="trace-option" onClick={() => handleSelect(info.id)}>
                                        <span className="trace-type">{getArtifactTypeLabel(info.type)}</span>
                                        <div className="option-details">
                                            <div className="option-title">{info.title || info.id}</div>
                                            <span className="option-id">{info.id.substring(0, 12)}</span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default TracePicker;

