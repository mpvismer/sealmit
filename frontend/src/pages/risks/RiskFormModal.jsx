import React, { useState, useEffect, useRef } from 'react';
import './RiskFormModal.css';

function RiskFormModal({
    type, // 'risk_hazard' or 'risk_cause'
    editingArtifact,
    artifacts,
    config,
    onSave,
    onCancel
}) {
    const isHazard = type === 'risk_hazard';

    const getInitialState = () => {
        if (editingArtifact) {
            return {
                title: editingArtifact.title,
                description: editingArtifact.description || '',
                severity: editingArtifact.severity || 'Medium',
                probability: editingArtifact.probability || 'Medium',
                category: editingArtifact.category || '',
                trace_ids: editingArtifact.trace_ids || [] // This will hold IDs we want to link to
            };
        }
        return {
            title: '',
            description: '',
            severity: 'Medium',
            probability: 'Medium',
            category: '',
            trace_ids: []
        };
    };

    const [formData, setFormData] = useState(getInitialState());
    const [showTracePicker, setShowTracePicker] = useState(false);
    const [traceSearch, setTraceSearch] = useState('');
    const pickerRef = useRef(null);

    // Initial traces calculation (if editing)
    useEffect(() => {
        // If we have traces in the project data, we should find related ones
        // But the artifacts object passed here might not contain traces list separately.
        // Actually, RiskView should pass existing traces if we want to show them in the modal.
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    const getTraceableArtifacts = () => {
        const allArtifacts = Object.values(artifacts);
        if (isHazard) {
            // Hazards can trace to Requirements (Mitigations)
            return allArtifacts.filter(a => a.type === 'requirement');
        } else {
            // Causes can trace to Hazards (Causes) and Requirements (Mitigations)
            return allArtifacts.filter(a => a.type === 'risk_hazard' || a.type === 'requirement');
        }
    };

    const filteredOptions = getTraceableArtifacts()
        .filter(a => !formData.trace_ids.includes(a.id))
        .filter(a => a.title.toLowerCase().includes(traceSearch.toLowerCase()) || a.id.toLowerCase().includes(traceSearch.toLowerCase()))
        .slice(0, 10);

    const addTrace = (id) => {
        setFormData(prev => ({ ...prev, trace_ids: [...prev.trace_ids, id] }));
        setShowTracePicker(false);
        setTraceSearch('');
    };

    const removeTrace = (id) => {
        setFormData(prev => ({ ...prev, trace_ids: prev.trace_ids.filter(tid => tid !== id) }));
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <form onSubmit={handleSubmit} className="risk-form">
                    <h3>{editingArtifact ? `Edit ${isHazard ? 'Hazard' : 'Cause'}` : `New ${isHazard ? 'Hazard' : 'Cause'}`}</h3>

                    <div className="form-group">
                        <label>Title</label>
                        <input
                            value={formData.title}
                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                            required
                            autoFocus
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label>{isHazard ? 'Severity' : 'Probability'}</label>
                            <select
                                value={isHazard ? formData.severity : formData.probability}
                                onChange={e => setFormData({ ...formData, [isHazard ? 'severity' : 'probability']: e.target.value })}
                            >
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Category</label>
                            <select
                                value={formData.category}
                                onChange={e => setFormData({ ...formData, category: e.target.value })}
                            >
                                <option value="">Select Category...</option>
                                {(config?.categories?.[type] || []).map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Description</label>
                        <textarea
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            rows={3}
                        />
                    </div>

                    <div className="form-group traceability-section" ref={pickerRef}>
                        <div className="label-row">
                            <label>Traceability (Links)</label>
                            <button
                                type="button"
                                className="add-trace-btn"
                                onClick={() => setShowTracePicker(!showTracePicker)}
                            >
                                (+) Add
                            </button>
                        </div>

                        {showTracePicker && (
                            <div className="trace-picker-popup">
                                <input
                                    type="text"
                                    placeholder="Search artifacts..."
                                    value={traceSearch}
                                    onChange={e => setTraceSearch(e.target.value)}
                                    autoFocus
                                />
                                <div className="trace-options-list">
                                    {filteredOptions.length === 0 ? (
                                        <div className="no-options">No artifacts found.</div>
                                    ) : (
                                        filteredOptions.map(a => (
                                            <div key={a.id} className="trace-option" onClick={() => addTrace(a.id)}>
                                                <span className="option-type">[{a.type.split('_').pop()}]</span>
                                                <span className="option-title">{a.title}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="selected-traces-list">
                            {formData.trace_ids.length === 0 && <div className="no-traces-msg">No links established.</div>}
                            {formData.trace_ids.map(id => {
                                const artifact = artifacts[id] || { title: 'Unknown', type: 'unknown' };
                                return (
                                    <div key={id} className="trace-chip">
                                        <span className="trace-type-label">{artifact.type.split('_').pop()}</span>
                                        <span className="trace-title">{artifact.title}</span>
                                        <button type="button" onClick={() => removeTrace(id)} className="remove-trace-btn">×</button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="form-actions">
                        <button type="submit" className="submit-btn">
                            {editingArtifact ? 'Update' : 'Save'}
                        </button>
                        <button type="button" onClick={onCancel} className="cancel-btn">
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default RiskFormModal;
