import React, { useState, useEffect } from 'react';
import { useProject } from '../../contexts/ProjectContext';
import FormModal from '../common/FormModal';
import TracePicker from '../common/TracePicker';
import './GenericFormModal.css';


const GenericFormModal = ({ definition, type, initialData, onSave, onCancel }) => {
    const { config, artifacts } = useProject();

    // Flatten initialData.fields for the form
    const getInitialFormData = () => {
        if (!initialData) return {};
        // New model: data is in fields dict
        if (initialData.fields) {
            return { ...initialData.fields };
        }
        // Legacy fallback: attributes
        const flattened = { ...initialData };
        if (flattened.attributes) {
            Object.assign(flattened, flattened.attributes);
            delete flattened.attributes;
        }
        return flattened;
    };

    const [formData, setFormData] = useState(getInitialFormData());
    const [isDirty, setIsDirty] = useState(false);
    const [expandedOptionals, setExpandedOptionals] = useState({});

    useEffect(() => {
        // Simple dirty check
        const initial = getInitialFormData();
        const currentJson = JSON.stringify(formData);
        const initialJson = JSON.stringify(initial);
        setIsDirty(currentJson !== initialJson);
    }, [formData, initialData]);

    const handleChange = (key, value) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    };

    const handleMultiChange = (key, e) => {
        const values = Array.from(e.target.selectedOptions, option => option.value);
        setFormData(prev => ({ ...prev, [key]: values }));
    };

    const toggleOptionalField = (key) => {
        setExpandedOptionals(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSubmit = () => {
        // Pack all form data into fields dict
        const artifact = {
            type: initialData?.type || type,
            fields: { ...formData }
        };
        onSave(artifact);
    };

    const renderField = (key, fieldDef) => {
        const value = formData[key] || '';
        const isRequired = !fieldDef.optional || fieldDef.unique;
        const isOptional = fieldDef.optional && !fieldDef.unique;
        const label = fieldDef.title || key;
        const requiredMark = isRequired ? ' *' : '';

        // Handle unique ID fields specially
        if (fieldDef.unique && key === 'id') {
            if (initialData) return null; // Don't edit ID on existing artifacts
            return (
                <div key={key} className="form-group">
                    <label>ID <small>(Auto-generated if empty)</small></label>
                    <input
                        type="text"
                        value={value}
                        onChange={e => handleChange(key, e.target.value)}
                        placeholder={fieldDef.prefix ? `${fieldDef.prefix}${fieldDef.prefix.endsWith('-') ? '' : '-' }...` : 'Auto-generated'}
                    />
                </div>
            );
        }

        // Handle optional fields with collapse/expand
        if (isOptional && !expandedOptionals[key] && !value) {
            return (
                <div key={key} className="form-group optional-collapsed">
                    <button
                        type="button"
                        className="btn-link"
                        onClick={() => toggleOptionalField(key)}
                    >
                        + Add {label}
                    </button>
                </div>
            );
        }

        // Determine field type for rendering
        const fieldType = fieldDef.type || 'text';

        switch (fieldType) {
            case 'text':
                return (
                    <div key={key} className="form-group">
                        <label htmlFor={key}>{label}{requiredMark}</label>
                        <input
                            id={key}
                            type="text"
                            value={value}
                            onChange={e => handleChange(key, e.target.value)}
                            aria-label={label}
                            required={isRequired}
                        />
                    </div>
                );
            case 'multiline_text':
                return (
                    <div key={key} className="form-group">
                        <label htmlFor={key}>{label}{requiredMark}</label>
                        <textarea
                            id={key}
                            value={value}
                            onChange={e => handleChange(key, e.target.value)}
                            aria-label={label}
                            required={isRequired}
                        />
                    </div>
                );
            case 'select':
                return (
                    <div key={key} className="form-group">
                        <label htmlFor={key}>{label}{requiredMark}</label>
                        <select
                            id={key}
                            value={value}
                            onChange={e => handleChange(key, e.target.value)}
                            aria-label={label}
                            required={isRequired}
                        >
                            <option value="">Select...</option>
                            {fieldDef.options && fieldDef.options.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                            ))}
                        </select>
                    </div>
                );
            case 'trace_incoming':
                // trace_incoming is view-only - shown via action button, not in forms
                return null;
            case 'trace_outgoing':
                // Resolve candidate artifacts
                let candidateType = fieldDef.target;

                const candidateTypes = Array.isArray(candidateType) ? candidateType : [candidateType];

                // Get artifacts for candidate types from nested structure
                const currentId = initialData?.fields?.id;
                const options = [];
                const artifactMap = {}; // For TracePicker: id -> artifact
                candidateTypes.forEach(cType => {
                    const typeArtifacts = artifacts?.[cType] || {};
                    Object.values(typeArtifacts).forEach(a => {
                        if (a.fields?.id !== currentId) {
                            options.push(a);
                            artifactMap[a.fields?.id] = a;
                        }
                    });
                });

                // Use picker style if specified
                const usePicker = fieldDef.style === 'picker';
                const allowMany = fieldDef.many !== false; // Default to true if not specified
                const selectedIds = Array.isArray(value) ? value : (value ? [value] : []);

                if (usePicker) {
                    return (
                        <div key={key} className="form-group">
                            <TracePicker
                                artifacts={artifactMap}
                                selectedIds={selectedIds}
                                onAdd={(id) => {
                                    if (allowMany) {
                                        handleChange(key, [...selectedIds, id]);
                                    } else {
                                        handleChange(key, [id]);
                                    }
                                }}
                                onRemove={(id) => {
                                    handleChange(key, selectedIds.filter(sid => sid !== id));
                                }}
                                allowedTypes={candidateTypes}
                                label={label + (isRequired ? ' *' : '')}
                                placeholder={`Search ${label.toLowerCase()}...`}
                                many={allowMany}
                            />
                        </div>
                    );
                }

                // Default: multi-select list
                return (
                    <div key={key} className="form-group">
                        <label>{label}{requiredMark} (Link)</label>
                        <select
                            multiple
                            value={selectedIds}
                            onChange={e => handleMultiChange(key, e)}
                            className="multi-select"
                        >
                            {options.map(opt => (
                                <option key={opt.fields?.id} value={opt.fields?.id}>
                                    {opt.fields?.id}: {opt.fields?.title || opt.fields?.description || ''}
                                </option>
                            ))}
                        </select>
                        <small className="help-text">Hold Ctrl/Cmd to select multiple</small>
                    </div>
                );
            default:
                // Default to text input for unknown types or fields without type
                if (!fieldDef.unique) {
                    return (
                        <div key={key} className="form-group">
                            <label htmlFor={key}>{label}{requiredMark}</label>
                            <input
                                id={key}
                                type="text"
                                value={value}
                                onChange={e => handleChange(key, e.target.value)}
                                aria-label={label}
                                required={isRequired}
                            />
                        </div>
                    );
                }
                return null;
        }
    };

    return (
        <FormModal
            title={`${initialData ? 'Edit' : 'Create'} ${definition.title || 'Artifact'}`}
            onClose={onCancel}
            onSave={handleSubmit}
            isDirty={isDirty}
            submitLabel={initialData ? 'Save' : 'Create'}
        >
            {Object.entries(definition.fields || {}).map(([key, fieldDef]) => renderField(key, fieldDef))}
        </FormModal>
    );
};

export default GenericFormModal;

