import React, { useState, useRef } from 'react';
import './ActivityFormModal.css';

function ActivityFormModal({
    editingActivity,
    artifacts,
    config,
    onSave,
    onCancel
}) {
    const getInitialState = () => {
        if (editingActivity) {
            return {
                title: editingActivity.title,
                description: editingActivity.description || '',
                method: editingActivity.method || 'test',
                procedure: editingActivity.procedure || '',
                setup: editingActivity.setup || '',
                passed: editingActivity.passed || false,
                category: editingActivity.category || '',
                trace_ids: editingActivity.trace_ids || []
            };
        }
        return {
            title: '',
            description: '',
            method: 'test',
            procedure: '',
            setup: '',
            passed: false,
            category: '',
            trace_ids: []
        };
    };

    const [formData, setFormData] = useState(getInitialState());
    const [showTracePicker, setShowTracePicker] = useState(false);
    const [traceSearch, setTraceSearch] = useState('');
    const pickerRef = useRef(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    const getTraceableArtifacts = () => {
        // Verification activities trace to Requirements (Verifies)
        return Object.values(artifacts).filter(a => a.type === 'requirement');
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
                <form onSubmit={handleSubmit} className="activity-form">
                    <h3>{editingActivity ? 'Edit Activity' : 'New Activity'}</h3>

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
                            <label>Method</label>
                            <select
                                value={formData.method}
                                onChange={e => setFormData({ ...formData, method: e.target.value })}
                            >
                                <option value="test">Test</option>
                                <option value="analysis">Analysis</option>
                                <option value="review">Review</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Category</label>
                            <select
                                value={formData.category}
                                onChange={e => setFormData({ ...formData, category: e.target.value })}
                            >
                                <option value="">Select Category...</option>
                                {(config?.categories?.['verification_activity'] || []).map(cat => (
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
                            rows={2}
                        />
                    </div>

                    <div className="form-group">
                        <label>Procedure</label>
                        <textarea
                            value={formData.procedure}
                            onChange={e => setFormData({ ...formData, procedure: e.target.value })}
                            rows={3}
                            placeholder="Step-by-step procedure..."
                        />
                    </div>

                    <div className="form-group">
                        <label>Setup</label>
                        <textarea
                            value={formData.setup}
                            onChange={e => setFormData({ ...formData, setup: e.target.value })}
                            rows={2}
                            placeholder="Prerequisites and setup..."
                        />
                    </div>

                    <div className="form-group checkbox-row">
                        <label className="checkbox-label">
                            <input
                                type="checkbox"
                                checked={formData.passed}
                                onChange={e => setFormData({ ...formData, passed: e.target.checked })}
                            />
                            <span>Passed</span>
                        </label>
                    </div>

                    <div className="form-group traceability-section" ref={pickerRef}>
                        <div className="label-row">
                            <label>Traceability (Verifies Requirements)</label>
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
                                    placeholder="Search requirements..."
                                    value={traceSearch}
                                    onChange={e => setTraceSearch(e.target.value)}
                                    autoFocus
                                />
                                <div className="trace-options-list">
                                    {filteredOptions.length === 0 ? (
                                        <div className="no-options">No requirements found.</div>
                                    ) : (
                                        filteredOptions.map(a => (
                                            <div key={a.id} className="trace-option" onClick={() => addTrace(a.id)}>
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
                                        <span className="trace-title">{artifact.title}</span>
                                        <button type="button" onClick={() => removeTrace(id)} className="remove-trace-btn">×</button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="form-actions">
                        <button type="submit" className="submit-btn">
                            {editingActivity ? 'Update' : 'Save'}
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

export default ActivityFormModal;
