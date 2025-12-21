import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './RequirementsView.css';

function RequirementsView() {
    const { projectName, levelName } = useParams();
    const [artifacts, setArtifacts] = useState({});
    const [settings, setSettings] = useState({
        enforce_single_parent: false,
        prevent_orphans_at_lower_levels: false
    });
    const [levels, setLevels] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState(null);
    const [validationError, setValidationError] = useState(null);
    const [showAddForm, setShowAddForm] = useState(false);
    const [config, setConfig] = useState(null);
    const [selectedRequirement, setSelectedRequirement] = useState(null);

    const [newReq, setNewReq] = useState({
        title: '',
        description: '',
        grouping_id: '',
        parent_ids: [],
        justification: '',
        category: ''
    });

    const fetchData = async () => {
        try {
            setLoading(true);
            const [projectRes, settingsRes] = await Promise.all([
                fetch(`/api/projects/${projectName}`),
                fetch(`/api/projects/${projectName}/settings`)
            ]);

            if (!projectRes.ok) throw new Error('Failed to fetch project data');

            const projectData = await projectRes.json();
            setArtifacts(projectData.artifacts);
            setConfig(projectData.config);

            // Extract levels/groupings
            const rawGroupings = projectData.config.groupings || projectData.config.levels || [];
            const normalizedLevels = rawGroupings.map((l, idx) => {
                if (typeof l === 'string') {
                    return { name: l, description: '', id: l, level: idx + 1 };
                }
                return { ...l, level: l.level || (idx + 1) };
            });
            // Sort by level
            normalizedLevels.sort((a, b) => a.level - b.level);

            setLevels(normalizedLevels);

            // Set default level if not set
            if (!newReq.grouping_id && normalizedLevels.length > 0) {
                setNewReq(prev => ({ ...prev, grouping_id: normalizedLevels[0].id }));
            }

            if (settingsRes.ok) {
                const settingsData = await settingsRes.json();
                setSettings(settingsData);
            }
        } catch (err) {
            console.error('Error fetching data:', err);
            setError('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const validateRequirement = (req, currentLevels, allReqs) => {
        if (!req.grouping_id) return { valid: false, message: 'Level is required' };

        const levelIndex = currentLevels.findIndex(l => l.id === req.grouping_id);
        if (levelIndex === -1) return { valid: false, message: 'Invalid level' };

        // 1. Single Parent Rule
        if (settings.enforce_single_parent && req.parent_ids && req.parent_ids.length > 1) {
            return { valid: false, message: 'Multiple parents not allowed' };
        }

        // 2. Orphan Rule & Hierarchy Rule
        if (levelIndex > 0) {
            // Should have a parent
            if (!req.parent_ids || req.parent_ids.length === 0) {
                if (settings.prevent_orphans_at_lower_levels) {
                    return { valid: false, message: 'Orphan requirement (missing parent)' };
                }
            } else {
                // Check if parents are from the correct level (immediate upper level)
                const parentLevelName = currentLevels[levelIndex - 1].name;
                // We need to look up parent objects. 'allReqs' is the artifacts map.
                for (const pid of req.parent_ids) {
                    const parent = allReqs[pid];
                    if (parent && parent.level !== parentLevelName) {
                        return { valid: false, message: `Invalid parent level. Expected parent from '${parentLevelName}'` };
                    }
                }
            }
        }

        return { valid: true };
    };

    useEffect(() => {
        fetchData();
    }, [projectName, levelName]);

    const handleSave = async (e) => {
        e.preventDefault();
        setError(null);
        setValidationError(null);

        // Run validation
        const validation = validateRequirement({
            ...newReq,
            parent_ids: newReq.parent_ids
        }, levels, artifacts);

        if (!validation.valid) {
            setValidationError(validation.message);
            return;
        }


        const payload = {
            type: 'requirement',
            title: newReq.title,
            description: newReq.description,
            justification: newReq.justification,
            grouping_id: newReq.grouping_id,
            parent_ids: newReq.parent_ids,
            category: newReq.category
        };

        try {
            const url = editingId
                ? `/api/artifacts/${projectName}/artifacts/${editingId}`
                : `/api/artifacts/${projectName}/artifacts`;

            const method = editingId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload)
            });

            if (res.ok) {
                setShowAddForm(false);
                setEditingId(null);
                setNewReq({
                    title: '',
                    description: '',
                    justification: '',
                    grouping_id: levels[0]?.id || '',
                    parent_ids: [],
                    category: ''
                });
                fetchData(); // Refresh list
            } else {
                const data = await res.json();
                setError(data.detail || 'Failed to save requirement');
            }
        } catch (err) {
            console.error('Error saving requirement:', err);
            setError('Failed to save requirement');
        }
    };

    const handleEdit = (req) => {
        // Find grouping_id from existing req, or map from level name if legacy
        let gid = req.grouping_id;
        if (!gid && req.level) {
            const found = levels.find(l => l.name === req.level);
            if (found) gid = found.id;
        }

        setNewReq({
            title: req.title,
            description: req.description || '',
            justification: req.justification || '',
            grouping_id: gid || levels[0]?.id || '',
            parent_ids: req.parent_ids || (req.parent_id ? [req.parent_id] : []),
            category: req.category || ''
        });
        setEditingId(req.id);
        setShowAddForm(true);
    };


    const handleCancel = () => {
        setShowAddForm(false);
        setEditingId(null);
        setValidationError(null);
        setNewReq({
            title: '',
            description: '',
            justification: '',
            grouping_id: levels[0]?.id || '',
            parent_ids: [],
            category: ''
        });
    };

    const handleParentChange = (e) => {
        const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);

        if (settings.enforce_single_parent && selectedOptions.length > 1) {
            // If single parent enforced, only keep the last selected
            setNewReq({ ...newReq, parent_ids: [selectedOptions[selectedOptions.length - 1]] });
        } else {
            setNewReq({ ...newReq, parent_ids: selectedOptions });
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this requirement? This action cannot be undone.')) {
            return;
        }

        try {
            const res = await fetch(`/api/artifacts/${projectName}/artifacts/${id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                fetchData(); // Refresh list
            } else {
                const data = await res.json();
                setError(data.detail || 'Failed to delete requirement');
            }
        } catch (err) {
            console.error('Error deleting requirement:', err);
            setError('Failed to delete requirement');
        }
    };

    const requirements = Object.values(artifacts).filter(a => a.type === 'requirement');
    const requirementsByLevel = levelName
        ? requirements.filter(r => r.level === decodeURIComponent(levelName))
        : requirements;

    // Build tree structure for selected level
    // Modified to include items with parents NOT in the current list as roots
    const buildTree = (reqs) => {
        const rootReqs = reqs.filter(r => {
            if (!r.parent_ids || r.parent_ids.length === 0) return true;
            // If none of the parents exist in the current filtered list, treat as root for this view
            const hasParentInView = r.parent_ids.some(pid => reqs.some(x => x.id === pid));
            return !hasParentInView;
        });

        const buildChildren = (parentId) => {
            return reqs.filter(r => r.parent_ids && r.parent_ids.includes(parentId));
        };

        return { roots: rootReqs, getChildren: buildChildren };
    };

    const { roots, getChildren } = buildTree(requirementsByLevel);

    if (loading) return <div>Loading requirements...</div>;

    const currentLevel = levels.find(l => l.name === decodeURIComponent(levelName || ''));

    return (
        <div className="requirements-view">
            <div className="view-header">
                <div className="header-left">
                    <h2>Requirements: {levelName ? decodeURIComponent(levelName) : 'All'}</h2>
                    <p className="view-description">
                        {currentLevel?.description || 'Define and manage project requirements'}
                    </p>
                </div>
                <button className="add-btn" onClick={() => setShowAddForm(true)}>
                    + Add Requirement
                </button>
            </div>

            <div className="main-content">
                {error && <div className="error-message">{error}</div>}

                {showAddForm && (
                    <form onSubmit={handleSave} className="add-form">
                        <h3>{editingId ? 'Edit Requirement' : 'New Requirement'}</h3>
                        {validationError && <div className="validation-error">{validationError}</div>}
                        <div className="form-group">
                            <label>Title</label>
                            <input
                                type="text"
                                value={newReq.title}
                                onChange={e => setNewReq({ ...newReq, title: e.target.value })}
                                required
                            />
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label>Level</label>
                                <select
                                    value={newReq.grouping_id}
                                    onChange={e => setNewReq({ ...newReq, grouping_id: e.target.value })}
                                >
                                    {levels.map(level => (
                                        <option key={level.id} value={level.id}>{level.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Category</label>
                                <select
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

                        <div className="form-group">
                            <label>
                                Parent Requirement(s)
                                {settings.enforce_single_parent && <span className="hint"> (Single parent only)</span>}
                            </label>
                            <select
                                multiple={!settings.enforce_single_parent}
                                value={settings.enforce_single_parent ? (newReq.parent_ids[0] || '') : newReq.parent_ids}
                                onChange={handleParentChange}
                                className="parent-select"
                                size={5}
                            >
                                {!settings.enforce_single_parent && <option value="">None (Hold Ctrl/Cmd to select multiple)</option>}
                                {settings.enforce_single_parent && <option value="">None</option>}
                                {settings.enforce_single_parent && <option value="">None</option>}
                                {(() => {
                                    // Filter parents to only show valid levels (immediate upper level)
                                    const currentLevelIndex = levels.findIndex(l => l.id === newReq.grouping_id);
                                    let validParentLevelName = null;
                                    if (currentLevelIndex > 0) {
                                        validParentLevelName = levels[currentLevelIndex - 1].name;
                                    }

                                    return requirements
                                        .filter(r => r.id !== editingId)
                                        .filter(r => !validParentLevelName || r.level === validParentLevelName)
                                        .map(r => (
                                            <option key={r.id} value={r.id}>{r.level}: {r.title}</option>
                                        ));
                                })()}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Description</label>
                            <textarea
                                value={newReq.description}
                                onChange={e => setNewReq({ ...newReq, description: e.target.value })}
                                rows={3}
                            />
                        </div>

                        <div className="form-group">
                            <label>Justification</label>
                            <textarea
                                value={newReq.justification}
                                onChange={e => setNewReq({ ...newReq, justification: e.target.value })}
                                placeholder="Rationale for this requirement..."
                                rows={2}
                            />
                        </div>

                        <div className="form-actions">
                            <button type="submit" className="submit-btn">
                                {editingId ? 'Update Requirement' : 'Save Requirement'}
                            </button>
                            <button type="button" className="cancel-btn" onClick={handleCancel}>
                                Cancel
                            </button>
                        </div>
                    </form>
                )}

                <div className="tree-view">
                    {roots.length === 0 ? (
                        <div className="empty-state">No requirements at this level yet.</div>
                    ) : (
                        roots.map(req => (
                            <RequirementTreeNode
                                key={req.id}
                                requirement={req}
                                getChildren={getChildren}
                                artifacts={artifacts}
                                levels={levels}
                                settings={settings}
                                validateRequirement={validateRequirement}
                                onSelect={setSelectedRequirement}
                                onEdit={handleEdit}
                                onDelete={handleDelete}
                                selected={selectedRequirement?.id === req.id}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

function RequirementTreeNode({ requirement, getChildren, artifacts, levels, settings, validateRequirement, onSelect, onEdit, onDelete, selected, depth = 0 }) {
    const [expanded, setExpanded] = useState(true);
    const children = getChildren(requirement.id);
    const hasChildren = children.length > 0;

    const validation = validateRequirement(requirement, levels, artifacts);

    return (
        <div className="tree-node" style={{ marginLeft: `${depth * 20}px` }}>
            <div className={`node-content ${selected ? 'selected' : ''}`}>
                <div className="node-header" onClick={() => onSelect(requirement)}>
                    {hasChildren && (
                        <button
                            className="expand-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                setExpanded(!expanded);
                            }}
                        >
                            {expanded ? '▼' : '▶'}
                        </button>
                    )}
                    {!hasChildren && <span className="expand-placeholder"></span>}

                    <div className="node-info">
                        <div className="node-title-row">
                            <span className="node-id">{requirement.id.substring(0, 8)}</span>
                            {requirement.category && (
                                <span className="node-category">{requirement.category}</span>
                            )}
                            <span className="node-title">{requirement.title}</span>
                            {!validation.valid && (
                                <span className="warning-icon" title={validation.message}>⚠️</span>
                            )}
                        </div>
                        {selected && (
                            <div className="node-details">
                                <p className="node-description">{requirement.description}</p>
                                {requirement.justification && (
                                    <p className="node-justification">
                                        <strong>Justification:</strong> {requirement.justification}
                                    </p>
                                )}
                                {requirement.parent_ids && requirement.parent_ids.length > 0 && (
                                    <div className="node-parents">
                                        <strong>Parents:</strong>
                                        {requirement.parent_ids.map(pid => (
                                            <span key={pid} className="parent-tag">
                                                {artifacts[pid]?.title || pid.substring(0, 8)}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="node-actions">
                        <button
                            className="edit-btn-inline"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(requirement);
                            }}
                            title="Edit"
                        >
                            ✎
                        </button>
                        <button
                            className="delete-btn-inline"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(requirement.id);
                            }}
                            title="Delete"
                        >
                            🗑️
                        </button>
                    </div>
                </div>
            </div>

            {expanded && hasChildren && (
                <div className="node-children">
                    {children.map(child => (
                        <RequirementTreeNode
                            key={child.id}
                            requirement={child}
                            getChildren={getChildren}
                            artifacts={artifacts}
                            levels={levels}
                            settings={settings}
                            validateRequirement={validateRequirement}
                            onSelect={onSelect}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            selected={selected}
                            depth={depth + 1}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default RequirementsView;
