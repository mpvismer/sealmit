import React, { useState, useRef } from 'react';
import TracePicker from '../../components/common/TracePicker';
import FormModal from '../../components/common/FormModal';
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
                trace_ids: editingReq.trace_ids || [], // Existing traces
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
                trace_ids: [],
                category: '',
                _showNotes: false
            };
        }
    };

    const initialReqState = useRef(getInitialState()).current;
    const [newReq, setNewReq] = useState(initialReqState);
    const [validationError, setValidationError] = useState(null);
    const [showParentPicker, setShowParentPicker] = useState(false);
    const [parentSearch, setParentSearch] = useState('');
    const parentPickerRef = useRef(null);

    // Check for dirty state
    const isDirty = JSON.stringify(newReq) !== JSON.stringify(initialReqState);

    // Handle Esc key for Parent Picker (FormModal handles the rest)
    // We can't easily hook into global keydown without conflicting or we use capture.
    // However, FormModal handles standard Esc. 
    // If showParentPicker is true, we want to close it, not the modal.
    // The previous implementation used a global key listener. We should keep it for the picker logic.
    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (showParentPicker) {
                    e.stopPropagation(); // Stop FormModal from closing
                    setShowParentPicker(false);
                }
            }
        };
        // Use capture to catch it before FormModal if necessary, or just bubble phase if FormModal listens on window too.
        // Modal uses document listener.
        document.addEventListener('keydown', handleKeyDown, true);
        return () => document.removeEventListener('keydown', handleKeyDown, true);
    }, [showParentPicker]);


    // Close parent picker when clicking outside
    React.useEffect(() => {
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


    const handleSubmit = async () => {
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

    return (
        <FormModal
            title={editingReq ? 'Edit Requirement' : 'New Requirement'}
            onClose={onCancel}
            onSave={handleSubmit}
            isDirty={isDirty}
            submitLabel={editingReq ? 'Update Requirement' : 'Save Requirement'}
            className="requirement-form-modal"
            formId="req-form"
        >
            {validationError && <div className="validation-error">{validationError}</div>}

            <div className="form-group">
                <label htmlFor="req-title">Title</label>
                <input
                    id="req-title"
                    type="text"
                    value={newReq.title}
                    onChange={e => setNewReq({ ...newReq, title: e.target.value })}
                    required
                    autoFocus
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

            <div className="form-group full-width">
                <TracePicker
                    artifacts={artifacts}
                    selectedIds={newReq.trace_ids || []}
                    onAdd={(id) => setNewReq(prev => ({ ...prev, trace_ids: [...(prev.trace_ids || []), id] }))}
                    onRemove={(id) => setNewReq(prev => ({ ...prev, trace_ids: (prev.trace_ids || []).filter(tid => tid !== id) }))}
                    allowedTypes={['risk_hazard', 'risk_cause']}
                    label="Mitigates (Hazards/Causes)"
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
        </FormModal>
    );
}

export default RequirementFormModal;

