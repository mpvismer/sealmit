import React, { useState, useEffect, useRef } from 'react';
import FormModal from '../../components/common/FormModal';

function RiskFormModal({
    type, // 'risk_hazard', 'risk_cause', 'risk_harm'
    editingArtifact,
    artifacts,
    config,
    onSave,
    onCancel
}) {
    const isHazard = type === 'risk_hazard';
    const isHarm = type === 'risk_harm';

    // Helper to generate IDs
    const generateId = () => {
        const prefix = isHazard ? 'HAZ' : (isHarm ? 'HARM' : 'CAUSE');
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return `${prefix}-${random}`;
    };

    const getInitialState = () => {
        if (editingArtifact) {
            return {
                id: editingArtifact.id,
                title: editingArtifact.title || '',
                description: editingArtifact.description || '',
                notes: editingArtifact.notes || '',
                severity: editingArtifact.severity || 'Medium',
                p2: editingArtifact.p2 || 'Medium',
                probability: editingArtifact.probability || 'Medium',
                hazard_type: editingArtifact.hazard_type || '',
                category: editingArtifact.category || '',
                clinical_rationale: editingArtifact.clinical_rationale || '',
                _showNotes: !!editingArtifact.description
            };
        } else {
            return {
                id: generateId(),
                title: '',
                description: '',
                notes: '',
                severity: 'Medium',
                p2: 'Medium',
                probability: 'Medium',
                hazard_type: '',
                category: '',
                clinical_rationale: '',
                _showNotes: false
            };
        }
    };

    // Use a ref to store the initial state for strict comparison, updating it only when editingArtifact changes significantly
    // However, since the modal is likely mounted/unmounted or the key changes, just computing it once is usually enough.
    // If the component is persistent we need to be careful.
    // Assuming the modal is re-mounted or key changes when editingArtifact changes (common pattern).
    // If not, we might need useEffect to reset.
    // Given the previous code used useEffect to reset form data, let's stick to that pattern but use initialization for clean dirty check.

    const [formData, setFormData] = useState(getInitialState());
    const [initialData, setInitialData] = useState(getInitialState());

    useEffect(() => {
        const newState = getInitialState();
        setFormData(newState);
        setInitialData(newState);
    }, [editingArtifact, type]);

    const isDirty = JSON.stringify(formData) !== JSON.stringify(initialData);

    const getTitle = () => {
        if (isHazard) return 'Hazardous Situation';
        if (isHarm) return 'Harm';
        return 'Cause';
    };

    const handleSave = () => {
        onSave(formData);
    };

    return (
        <FormModal
            title={editingArtifact ? `Edit ${getTitle()}` : `New ${getTitle()}`}
            onClose={onCancel}
            onSave={handleSave}
            isDirty={isDirty}
            submitLabel={editingArtifact ? 'Update' : 'Save'}
            formId="risk-form"
        >
            <div className="form-group full-width">
                <label>ID (Unique Code)</label>
                <input
                    value={formData.id}
                    onChange={e => setFormData({ ...formData, id: e.target.value })}
                    required
                    placeholder={`e.g. ${isHazard ? 'HAZ-001' : (isHarm ? 'HARM-001' : 'CAUSE-001')}`}
                />
            </div>

            <div className="form-group full-width">
                <label>Title</label>
                <input
                    value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    required
                    autoFocus
                    placeholder={`Enter ${getTitle()} Title...`}
                />
            </div>

            <div className="form-row">
                <div className="form-group">
                    <label>{isHazard || isHarm ? 'Severity' : 'Probability'}</label>
                    <select
                        value={isHazard || isHarm ? formData.severity : formData.probability}
                        onChange={e => setFormData({ ...formData, [isHazard || isHarm ? 'severity' : 'probability']: e.target.value })}
                    >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                    </select>
                </div>

                {isHazard && (
                    <div className="form-group">
                        <label>Probability (P2)</label>
                        <select
                            value={formData.p2 || 'Medium'}
                            onChange={e => setFormData({ ...formData, p2: e.target.value })}
                        >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>
                    </div>
                )}
            </div>

            {isHazard && (
                <div className="form-group full-width">
                    <label>Hazard Type</label>
                    <select
                        value={formData.hazard_type}
                        onChange={e => setFormData({ ...formData, hazard_type: e.target.value })}
                    >
                        <option value="">Select Type...</option>
                        {(config?.hazard_types || []).map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                </div>
            )}

            {isHarm && (
                <div className="form-group full-width">
                    <label>Clinical Rationale</label>
                    <textarea
                        value={formData.clinical_rationale}
                        onChange={e => setFormData({ ...formData, clinical_rationale: e.target.value })}
                        rows={2}
                        placeholder="Explain severity based on clinical data..."
                    />
                </div>
            )}

            <div className="form-group full-width">
                <label>
                    Notes
                    <button
                        type="button"
                        className="toggle-notes-btn"
                        onClick={() => setFormData(prev => ({ ...prev, _showNotes: !prev._showNotes }))}
                        style={{ marginLeft: '10px', fontSize: '0.8em', cursor: 'pointer', background: 'none', border: 'none', color: '#007bff', textDecoration: 'underline' }}
                    >
                        {formData._showNotes || formData.description ? '(- Hide)' : '(+ Add Notes)'}
                    </button>
                </label>
                {(formData._showNotes || formData.description) && (
                    <textarea
                        value={formData.description}
                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                        rows={3}
                        placeholder="Internal notes..."
                    />
                )}
            </div>
        </FormModal>
    );
}

export default RiskFormModal;

