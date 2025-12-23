import React, { useState, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';
import './RequirementFormModal.css';

function RequirementFormModal({
    editingReq,
    levels,
    artifacts,
    settings,
    levelName,
    config,
    requirements,
    onSave,
    onCancel
}) {
    const defaultGroupingId = levels[0]?.id || '';

    // Initial state setup
    const getInitialState = () => {
        if (editingReq) {
            let gid = editingReq.grouping_id;
            if (!gid && editingReq.level) {
                const found = levels.find(l => l.name === editingReq.level);
                if (found) gid = found.id;
            }

            return {
                title: editingReq.title,
                description: editingReq.description || '',
                justification: editingReq.justification || '',
                grouping_id: gid || defaultGroupingId,
                parent_ids: editingReq.parent_ids || (editingReq.parent_id ? [editingReq.parent_id] : []),
                category: editingReq.category || '',
                _showNotes: !!editingReq.description
            };
        } else {
            // New Requirement
            // If levelName is provided (filtered view), default to that level
            let initialGid = defaultGroupingId;
            if (levelName) {
                const found = levels.find(l => l.name === decodeURIComponent(levelName));
                if (found) initialGid = found.id;
            }

            return {
                title: '',
                description: '',
                justification: '',
                grouping_id: initialGid,
                parent_ids: [],
                category: '',
                _showNotes: false
            };
        }
    };

    const initialReqState = useRef(getInitialState()).current;
    const [newReq, setNewReq] = useState(initialReqState);
    const [validationError, setValidationError] = useState(null);
    const [showConfirmDiscard, setShowConfirmDiscard] = useState(false);
    const [showParentPicker, setShowParentPicker] = useState(false);
    const [parentSearch, setParentSearch] = useState('');
    const parentPickerRef = useRef(null);

    // Check for dirty state
    const isDirty = JSON.stringify(newReq) !== JSON.stringify(initialReqState);

    // Block navigation if dirty
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            isDirty && currentLocation.pathname !== nextLocation.pathname
    );

    useEffect(() => {
        if (blocker.state === 'blocked') {
            setShowConfirmDiscard(true);
        }
    }, [blocker]);

    // Warn on browser close/refresh
    useEffect(() => {
        const handleBeforeUnload = (e) => {
            if (isDirty) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isDirty]);

    // Lock body scroll when modal is open
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    // Close parent picker when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (parentPickerRef.current && !parentPickerRef.current.contains(event.target)) {
                setShowParentPicker(false);
            }
        }
        if (showParentPicker) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showParentPicker]);

    const handleConfirmDiscard = () => {
        if (blocker.state === 'blocked') {
            blocker.proceed();
        } else {
            onCancel();
        }
    };

    const handleCancelDiscard = () => {
        if (blocker.state === 'blocked') {
            blocker.reset();
        }
        setShowConfirmDiscard(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Pass to parent logic for validation & API call
        // We'll let parent handle success/failure
        const result = await onSave(newReq);
        if (result && !result.success) {
            setValidationError(result.message);
        }
    };

    // Calculate valid parents for the picker
    const selectedLevel = levels.find(l => l.id === newReq.grouping_id);
    let allowedParentLevel = null;
    if (selectedLevel && selectedLevel.parent_id) {
        allowedParentLevel = levels.find(l => l.id === selectedLevel.parent_id);
    }

    const validParents = requirements
        .filter(r => r.id !== editingReq?.id)
        .filter(r => {
            if (!allowedParentLevel) return false;
            // Must be in parent level
            const matchLevel = (r.grouping_id === allowedParentLevel.id) || (!r.grouping_id && r.level === allowedParentLevel.name);
            if (!matchLevel) return false;

            // Must not be already selected
            if (newReq.parent_ids.includes(r.id)) return false;

            // Filter by search term
            if (parentSearch && !r.title.toLowerCase().includes(parentSearch.toLowerCase())) return false;

            return true;
        });

    const selectParent = (r) => {
        if (settings.enforce_single_parent) {
            setNewReq({ ...newReq, parent_ids: [r.id] });
            setShowParentPicker(false);
        } else {
            setNewReq(prev => ({ ...prev, parent_ids: [...prev.parent_ids, r.id] }));
            setShowParentPicker(false);
        }
        setParentSearch('');
    };

    const handlePickerBlur = (e) => {
        // If the new focus is not within the picker container, close the picker
        if (parentPickerRef.current && !parentPickerRef.current.contains(e.relatedTarget)) {
            setShowParentPicker(false);
        }
    };

    if (showConfirmDiscard) {
        return (
            <div className="modal-overlay">
                <div className="modal-content">
                    <h3>Unsaved Changes</h3>
                    <p>You have unsaved changes. Are you sure you want to discard them?</p>
                    <div className="form-actions">
                        <button className="delete-btn-inline" onClick={handleConfirmDiscard}>Discard Changes</button>
                        <button className="cancel-btn" onClick={handleCancelDiscard}>Keep Editing</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <form onSubmit={handleSubmit} className="add-form">
                    <h3>{editingReq ? 'Edit Requirement' : 'New Requirement'}</h3>
                    {validationError && <div className="validation-error">{validationError}</div>}
                    <div className="form-group">
                        <label htmlFor="req-title">Title</label>
                        <input
                            id="req-title"
                            type="text"
                            value={newReq.title}
                            onChange={e => setNewReq({ ...newReq, title: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="req-level">Level</label>
                            <select
                                id="req-level"
                                value={newReq.grouping_id}
                                onChange={e => setNewReq({ ...newReq, grouping_id: e.target.value })}
                            >
                                {levels.map(level => (
                                    <option key={level.id} value={level.id}>{level.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label htmlFor="req-category">Category</label>
                            <select
                                id="req-category"
                                value={newReq.category}
                                onChange={e => setNewReq({ ...newReq, category: e.target.value })}
                            >
                                <option value="">Select Category...</option>
                                {(() => {
                                    const currentLevel = levels.find(l => l.id === newReq.grouping_id);
                                    const levelId = currentLevel?.id || newReq.grouping_id;
                                    const cats = config?.categories?.[`requirement_${levelId}`] || [];
                                    return cats.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ));
                                })()}
                            </select>
                        </div>
                    </div>

                    <div
                        className="form-group"
                        ref={parentPickerRef}
                        onBlur={handlePickerBlur}
                    >
                        <div className="label-row" style={{ display: 'flex', alignItems: 'center', marginBottom: '6px' }}>
                            <label htmlFor="req-parents" style={{ marginBottom: 0, marginRight: '8px' }}>
                                Parent Requirement(s)
                                {settings.enforce_single_parent && <span className="hint"> (Single parent only)</span>}
                            </label>
                            {(!settings.enforce_single_parent || newReq.parent_ids.length === 0) && (
                                <button
                                    type="button"
                                    className="add-parent-btn"
                                    onClick={() => {
                                        setShowParentPicker(!showParentPicker);
                                        setParentSearch('');
                                    }}
                                    aria-label="Toggle parent menu"
                                    aria-expanded={showParentPicker}
                                >
                                    (+) Add
                                </button>
                            )}
                        </div>

                        {/* Parent Picker Popup */}
                        {showParentPicker && (
                            <div className="parent-picker-popup">
                                <input
                                    type="text"
                                    className="parent-search-input"
                                    placeholder="Search parents..."
                                    value={parentSearch}
                                    onChange={(e) => setParentSearch(e.target.value)}
                                    autoFocus
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            if (validParents.length > 0) {
                                                selectParent(validParents[0]);
                                            }
                                        } else if (e.key === 'Escape') {
                                            e.preventDefault();
                                            setShowParentPicker(false);
                                        }
                                    }}
                                />
                                <div className="parent-options-list">
                                    {validParents.length === 0 ? (
                                        <div className="no-options">No matching parents found.</div>
                                    ) : (
                                        validParents.map(r => (
                                            <div
                                                key={r.id}
                                                className="parent-option"
                                                onClick={() => selectParent(r)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        selectParent(r);
                                                    }
                                                }}
                                                role="button"
                                                tabIndex={0}
                                            >
                                                <span className="option-title">{r.title}</span>
                                                <span className="option-id">#{r.id.substring(0, 6)}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Selected Parents List */}
                        <div className="selected-parents-list">
                            {newReq.parent_ids.length === 0 && (
                                <div className="no-parents-msg">No parents selected.</div>
                            )}
                            {newReq.parent_ids.map(pid => {
                                const parent = requirements.find(r => r.id === pid) || artifacts[pid] || { title: 'Unknown', id: pid };
                                return (
                                    <div key={pid} className="parent-item-chip">
                                        <span className="parent-chip-label">{parent.title}</span>
                                        <span className="parent-chip-id">#{parent.id ? parent.id.substring(0, 6) : pid.substring(0, 6)}</span>
                                        <button
                                            type="button"
                                            className="remove-parent-btn"
                                            onClick={() => setNewReq(prev => ({
                                                ...prev,
                                                parent_ids: prev.parent_ids.filter(id => id !== pid)
                                            }))}
                                            title="Remove parent"
                                        >
                                            ×
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="req-justification">Justification</label>
                        <textarea
                            id="req-justification"
                            value={newReq.justification}
                            onChange={e => setNewReq({ ...newReq, justification: e.target.value })}
                            placeholder="Rationale for this requirement..."
                            rows={2}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="req-notes">
                            Notes
                            <button
                                type="button"
                                className="toggle-notes-btn"
                                onClick={() => setNewReq(prev => ({ ...prev, _showNotes: !prev._showNotes }))}
                                style={{ marginLeft: '10px', fontSize: '0.8em', cursor: 'pointer', background: 'none', border: 'none', color: '#007bff', textDecoration: 'underline' }}
                            >
                                {newReq._showNotes || newReq.description ? '(- Hide)' : '(+ Add Notes)'}
                            </button>
                        </label>
                        {(newReq._showNotes || newReq.description) && (
                            <textarea
                                id="req-notes"
                                value={newReq.description}
                                onChange={e => setNewReq({ ...newReq, description: e.target.value })}
                                rows={3}
                                placeholder="Optional notes for this requirement..."
                            />
                        )}
                    </div>

                    <div className="form-actions">
                        <button type="submit" className="submit-btn" disabled={!isDirty}>
                            {editingReq ? 'Update Requirement' : 'Save Requirement'}
                        </button>
                        <button type="button" className="cancel-btn" onClick={() => {
                            if (isDirty) {
                                setShowConfirmDiscard(true);
                            } else {
                                onCancel();
                            }
                        }}>
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default RequirementFormModal;
