import React, { useState, useEffect } from 'react';
import { useProject } from '../../contexts/ProjectContext';
import './GenericFormModal.css';

const GenericFormModal = ({ definition, type, initialData, onSave, onCancel }) => {
    const { config, artifacts } = useProject();
    const [formData, setFormData] = useState(initialData || {});

    const handleChange = (key, value) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    };

    const handleMultiChange = (key, e) => {
        const values = Array.from(e.target.selectedOptions, option => option.value);
        setFormData(prev => ({ ...prev, [key]: values }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        // Pack data: ID, Title at top level, others in attributes
        const topLevelKeys = ['id', 'title', 'description', 'type'];
        const attributes = {};
        const topLevel = {};

        // Always ensure type is set
        topLevel.type = initialData?.type || type;

        Object.entries(formData).forEach(([key, value]) => {
            if (topLevelKeys.includes(key)) {
                topLevel[key] = value;
            } else {
                attributes[key] = value;
            }
        });

        const artifact = {
            ...topLevel,
            attributes
        };
        onSave(artifact);
    };

    const renderField = (key, fieldDef) => {
        const value = formData[key] || '';

        if (key === 'id') {
            if (initialData) return null; // Don't edit ID
            return (
                <div key={key} className="form-group">
                    <label>ID (Auto-generated if empty)</label>
                    <input
                        type="text"
                        value={value}
                        onChange={e => handleChange(key, e.target.value)}
                        placeholder={`${fieldDef.prefix}-...`}
                    />
                </div>
            );
        }

        switch (fieldDef.type) {
            case 'text':
            case 'unique':
                return (
                    <div key={key} className="form-group">
                        <label>{fieldDef.title || key}</label>
                        <input
                            type="text"
                            value={value}
                            onChange={e => handleChange(key, e.target.value)}
                        />
                    </div>
                );
            case 'multiline_text':
                return (
                    <div key={key} className="form-group">
                        <label>{fieldDef.title || key}</label>
                        <textarea
                            value={value}
                            onChange={e => handleChange(key, e.target.value)}
                        />
                    </div>
                );
            case 'select':
                return (
                    <div key={key} className="form-group">
                        <label>{fieldDef.title || key}</label>
                        <select value={value} onChange={e => handleChange(key, e.target.value)}>
                            <option value="">Select...</option>
                            {fieldDef.options && fieldDef.options.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                            ))}
                        </select>
                    </div>
                );
            case 'trace_outgoing':
            case 'trace_incoming':
                // Resolve candidate artifacts
                // For trace_outgoing, target is what we point TO.
                // For trace_incoming, source is what points TO US.
                
                let candidateType = null;
                if (fieldDef.type === 'trace_outgoing') {
                    candidateType = fieldDef.target;
                } else {
                    candidateType = fieldDef.source;
                }
                
                // Normalize to array for searching
                const candidateTypes = Array.isArray(candidateType) ? candidateType : [candidateType];
                
                // Filter artifacts
                const options = Object.values(artifacts || {}).filter(a => 
                    candidateTypes.includes(a.type) && a.id !== initialData?.id
                );

                // Check if multiple values allowed (default yes for traces, usually)
                // We'll use multiple select for now
                return (
                    <div key={key} className="form-group">
                        <label>{fieldDef.title || key} (Link)</label>
                        <select 
                            multiple 
                            value={Array.isArray(value) ? value : (value ? [value] : [])} 
                            onChange={e => handleMultiChange(key, e)}
                            className="multi-select"
                        >
                            {options.map(opt => (
                                <option key={opt.id} value={opt.id}>
                                    {opt.id}: {opt.title}
                                </option>
                            ))}
                        </select>
                        <small className="help-text">Hold Ctrl/Cmd to select multiple</small>
                    </div>
                );
             case 'trace': // Legacy fallback
                return null;
            default:
                return null;
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <h2>{initialData ? 'Edit' : 'Create'} {definition.title || 'Artifact'}</h2>
                <form onSubmit={handleSubmit}>
                    {Object.entries(definition.fields || {}).map(([key, fieldDef]) => renderField(key, fieldDef))}

                    <div className="modal-actions">
                        <button type="button" onClick={onCancel} className="cancel-btn">Cancel</button>
                        <button type="submit" className="save-btn">Save</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default GenericFormModal;
