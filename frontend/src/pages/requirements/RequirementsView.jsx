import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './RequirementsView.css';
import RequirementFormModal from './RequirementFormModal';
import TraceabilitySection from '../../components/TraceabilitySection';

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
    const [traces, setTraces] = useState([]);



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
            if (projectData.traces) setTraces(projectData.traces);

            // Extract levels/groupings
            const rawLevels = projectData.config.levels || projectData.config.groupings || [];

            // Normalize and compute depth
            // First pass: normalize structure
            let normalizedLevels = rawLevels.map((l, idx) => {
                if (typeof l === 'string') {
                    return { name: l, description: '', id: `lvl_${idx}`, parent_id: idx > 0 ? `lvl_${idx - 1}` : null };
                }
                return { ...l, parent_id: l.parent_id !== undefined ? l.parent_id : null };
            });

            // Compute depth
            const getDepth = (lvl, all, visited = new Set()) => {
                if (!lvl.parent_id) return 1;
                if (visited.has(lvl.id)) return 999; // Cycle
                visited.add(lvl.id);
                const parent = all.find(p => p.id === lvl.parent_id);
                return parent ? 1 + getDepth(parent, all, visited) : 1;
            };

            normalizedLevels = normalizedLevels.map(l => ({
                ...l,
                depth: getDepth(l, normalizedLevels)
            }));

            // Sort by depth
            normalizedLevels.sort((a, b) => a.depth - b.depth);

            setLevels(normalizedLevels);

            // Set default level if not set
            // if (!newReq.grouping_id && normalizedLevels.length > 0) {
            //     setNewReq(prev => ({ ...prev, grouping_id: normalizedLevels[0].id }));
            // }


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

        const currentLevel = currentLevels.find(l => l.id === req.grouping_id);
        if (!currentLevel) return { valid: false, message: 'Invalid level' };

        // 1. Single Parent Rule
        if (settings.enforce_single_parent && req.parent_ids && req.parent_ids.length > 1) {
            return { valid: false, message: 'Multiple parents not allowed' };
        }

        // 2. Orphan Rule & Hierarchy Rule
        // Only if not top level (depth > 1 or has parent_id)
        if (currentLevel.parent_id) {
            // Should have a parent
            if (!req.parent_ids || req.parent_ids.length === 0) {
                if (settings.prevent_orphans_at_lower_levels) {
                    return { valid: false, message: 'Orphan requirement (missing parent)' };
                }
            } else {
                // Check if parents are from the correct level (immediate parent level)
                const parentLevel = currentLevels.find(l => l.id === currentLevel.parent_id);
                if (parentLevel) {
                    // We need to look up parent objects. 'allReqs' is the artifacts map.
                    for (const pid of req.parent_ids) {
                        const parent = allReqs[pid];
                        // Parent must be in the parentLevel
                        // Check parent's level name or grouping_id
                        // Existing artifacts might store 'level' name (legacy) or 'grouping_id'
                        // We need to match parent's level to parentLevel
                        let parentLevelId = parent.grouping_id;
                        if (!parentLevelId && parent.level) {
                            // Map legacy string level name to id
                            const mapped = currentLevels.find(l => l.name === parent.level);
                            if (mapped) parentLevelId = mapped.id;
                        }

                        if (parentLevelId !== parentLevel.id) {
                            return { valid: false, message: `Invalid parent level. Expected parent from '${parentLevel.name}'` };
                        }
                    }
                }
            }
        }

        return { valid: true };
    };

    useEffect(() => {
        fetchData();
    }, [projectName, levelName]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !showAddForm) {
                setSelectedRequirement(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showAddForm]);

    const handleSave = async (reqToSave) => {
        setError(null);
        setValidationError(null);

        // Validation is now handled inside Modal or passed back, but server validation still matters
        // Actually, validation logic is in Modal now? Or we should reuse validateRequirement?

        // Let's run validation here too to be safe/consistent if modal calls this
        const validation = validateRequirement(reqToSave, levels, artifacts);
        if (!validation.valid) {
            return { success: false, message: validation.message };
        }

        const payload = {
            type: 'requirement',
            title: reqToSave.title,
            description: reqToSave.description,
            justification: reqToSave.justification,
            grouping_id: reqToSave.grouping_id,
            parent_ids: reqToSave.parent_ids,
            category: reqToSave.category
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
                fetchData(); // Refresh list
                return { success: true };
            } else {
                const data = await res.json();
                setError(data.detail || 'Failed to save requirement');
                return { success: false, message: data.detail || 'Failed to save requirement' };
            }
        } catch (err) {
            console.error('Error saving requirement:', err);
            setError('Failed to save requirement');
            return { success: false, message: 'Failed to save requirement' };
        }
    };

    const handleEdit = (req) => {
        // Find grouping_id from existing req, or map from level name if legacy
        setEditingId(req.id);
        setShowAddForm(true);
    };

    const handleCancel = () => {
        setShowAddForm(false);
        setEditingId(null);
        setValidationError(null);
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
    let requirementsToDisplay = requirements;

    // Filter by level if levelName is selected
    const currentLevel = levels.find(l => l.name === decodeURIComponent(levelName || ''));
    if (levelName) {
        // Map legacy string level checks too
        requirementsToDisplay = requirements.filter(r => {
            if (r.grouping_id === currentLevel?.id) return true;
            if (!r.grouping_id && r.level === levelName) return true;
            return false;
        });
    }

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

    const { roots, getChildren } = buildTree(requirementsToDisplay);

    if (loading) return <div>Loading requirements...</div>;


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

                    <RequirementFormModal
                        editingReq={editingId ? artifacts[editingId] : null}
                        levels={levels}
                        artifacts={artifacts}
                        settings={settings}
                        levelName={levelName ? decodeURIComponent(levelName) : null}
                        config={config}
                        requirements={requirements}
                        onSave={handleSave}
                        onCancel={handleCancel}
                    />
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
                                traces={traces}
                                onTraceAdded={fetchData}
                                projectName={projectName}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

function RequirementTreeNode({ requirement, getChildren, artifacts, levels, settings, validateRequirement, onSelect, onEdit, onDelete, selected, depth = 0, traces, onTraceAdded, projectName }) {
    const [expanded, setExpanded] = useState(true);
    const children = getChildren(requirement.id);
    const hasChildren = children.length > 0;

    const validation = validateRequirement(requirement, levels, artifacts);

    return (
        <div className="tree-node" style={{ marginLeft: `${depth * 20}px` }}>
            <div className={`node-content ${selected ? 'selected' : ''}`}>
                <div
                    className="node-header"
                    onClick={() => onSelect(selected ? null : requirement)}
                    onDoubleClick={(e) => {
                        e.stopPropagation();
                        onEdit(requirement);
                    }}
                >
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

                                <div className="node-traces">
                                    <hr style={{ margin: '10px 0', borderColor: '#eee' }} />
                                    <strong>Traceability:</strong>
                                    {traces && (
                                        <div className="existing-traces">
                                            {traces.filter(t => t.source_id === requirement.id || t.target_id === requirement.id).map((t, idx) => {
                                                const otherId = t.source_id === requirement.id ? t.target_id : t.source_id;
                                                const otherArtifact = artifacts[otherId];
                                                const direction = t.source_id === requirement.id ? '->' : '<-';
                                                return (
                                                    <div key={idx} className="trace-item">
                                                        <span className="trace-arrow">{direction} {t.type}</span>: {otherArtifact ? otherArtifact.title : otherId}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                    <div style={{ marginTop: '10px' }}>
                                        <TraceabilitySection
                                            projectName={projectName}
                                            sourceArtifactId={requirement.id}
                                            artifacts={artifacts}
                                            onTraceAdded={onTraceAdded}
                                            linkTypes={['mitigates']}
                                            targetTypes={['risk_hazard', 'risk_cause']}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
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
                            traces={traces}
                            onTraceAdded={onTraceAdded}
                            projectName={projectName}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default RequirementsView;
