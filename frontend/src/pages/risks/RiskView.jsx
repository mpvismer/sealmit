import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import RiskFormModal from './RiskFormModal';
import RiskEntryModal from './RiskEntryModal';
import './RiskView.css';

function RiskView({ view = 'matrix' }) {
    const { projectName } = useParams();
    const [artifacts, setArtifacts] = useState({});
    const [config, setConfig] = useState(null);
    const [traces, setTraces] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [modalType, setModalType] = useState('risk_hazard');
    const [editingArtifact, setEditingArtifact] = useState(null);
    const [showEntryModal, setShowEntryModal] = useState(false);

    const fetchArtifacts = () => {
        setLoading(true);
        fetch(`/api/projects/${projectName}`)
            .then(res => res.json())
            .then(data => {
                setArtifacts(data.artifacts);
                setConfig(data.config);
                setTraces(data.traces || []);
                setLoading(false);
            })
            .catch(err => {
                console.error('Error fetching artifacts:', err);
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchArtifacts();
    }, [projectName]);

    // Data Processing
    const hazards = useMemo(() => Object.values(artifacts).filter(a => a.type === 'risk_hazard'), [artifacts]);
    const causes = useMemo(() => Object.values(artifacts).filter(a => a.type === 'risk_cause'), [artifacts]);
    const harms = useMemo(() => Object.values(artifacts).filter(a => a.type === 'risk_harm'), [artifacts]);

    // Combined Mitigation Table Data
    const cmtData = useMemo(() => {
        const rows = [];

        // Helper to find mitigations (Requirements)
        function getMitigations(artifactIds) {
            const mitigationIds = new Set();
            const validIds = artifactIds.filter(id => id);

            traces.forEach(t => {
                // Req -> Mitigates -> Target
                if (validIds.includes(t.target_id) && artifacts[t.source_id]?.type === 'requirement') {
                    mitigationIds.add(t.source_id);
                }
            });

            return Array.from(mitigationIds).map(id => artifacts[id]);
        }

        // 1. Hazard-driven pairs
        hazards.forEach(h => {
            // Find linked causes
            const linkedCauseIds = traces
                .filter(t => (t.source_id === h.id && artifacts[t.target_id]?.type === 'risk_cause') ||
                    (t.target_id === h.id && artifacts[t.source_id]?.type === 'risk_cause'))
                .map(t => t.source_id === h.id ? t.target_id : t.source_id);

            const uniqueCauseIds = [...new Set(linkedCauseIds)];
            const causeList = uniqueCauseIds.length > 0 ? uniqueCauseIds : [null];

            // Find linked harms (Hazard -> Harm)
            // Assuming CAUSES trace or MITIGATES? Usually Hazard CAUSES Harm.
            // Let's look for traces where Source=Hazard, Target=Harm, Type=CAUSES
            // Or Source=Harm, Target=Hazard, Type=CAUSES (Harm caused by Hazard)
            const linkedHarmIds = traces
                .filter(t => (t.source_id === h.id && artifacts[t.target_id]?.type === 'risk_harm') ||
                    (t.target_id === h.id && artifacts[t.source_id]?.type === 'risk_harm'))
                .map(t => t.source_id === h.id ? t.target_id : t.source_id);

            const uniqueHarmIds = [...new Set(linkedHarmIds)];
            const harmList = uniqueHarmIds.length > 0 ? uniqueHarmIds : [null];

            // Cross product Cause x Harm
            causeList.forEach(cId => {
                harmList.forEach(harmId => {
                    const cause = cId ? artifacts[cId] : null;
                    const harm = harmId ? artifacts[harmId] : null;

                    rows.push({
                        hazard: h,
                        cause: cause,
                        harm: harm,
                        mitigations: getMitigations([h.id, cId, harmId])
                    });
                });
            });
        });

        // 2. Orphan Causes (Causes not linked to any hazard)
        causes.forEach(c => {
            const hasHazardLink = traces.some(t =>
                (t.source_id === c.id && artifacts[t.target_id]?.type === 'risk_hazard') ||
                (t.target_id === c.id && artifacts[t.source_id]?.type === 'risk_hazard')
            );

            if (!hasHazardLink) {
                rows.push({ hazard: null, cause: c, harm: null, mitigations: getMitigations([c.id]) });
            }
        });

        // 3. Orphan Harms (Harms not linked to any hazard)
        harms.forEach(harm => {
            const hasHazardLink = traces.some(t =>
                (t.source_id === harm.id && artifacts[t.target_id]?.type === 'risk_hazard') ||
                (t.target_id === harm.id && artifacts[t.source_id]?.type === 'risk_hazard')
            );

            if (!hasHazardLink) {
                rows.push({ hazard: null, cause: null, harm: harm, mitigations: getMitigations([harm.id]) });
            }
        });

        return rows;
    }, [hazards, causes, harms, traces, artifacts]);


    const handleSave = async (formData) => {
        const payload = { type: modalType, ...formData };
        await saveArtifact(payload, editingArtifact ? editingArtifact.id : null);
        setShowModal(false);
        setEditingArtifact(null);
    };

    const saveArtifact = async (payload, id = null, shouldFetch = true) => {
        try {
            const url = id
                ? `/api/artifacts/${projectName}/artifacts/${id}`
                : `/api/artifacts/${projectName}/artifacts`;

            const method = id ? 'PUT' : 'POST';
            const body = payload; // id is in payload if creating new with specific ID

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                if (shouldFetch) {
                    fetchArtifacts();
                }
                return await res.json();
            } else {
                alert('Failed to save artifact');
                return null;
            }
        } catch (err) {
            console.error('Error saving artifact:', err);
            alert('Error saving artifact');
            return null;
        }
    };

    const handleEntrySave = async (entryData) => {
        // 1. Ensure Cause Exists
        let causeId = entryData.cause.id;
        if (entryData.cause.mode === 'new') {
            await saveArtifact({ type: 'risk_cause', ...entryData.cause }, causeId, false);
        }

        // 2. Ensure Hazard Exists
        let hazardId = entryData.hazard.id;
        if (entryData.hazard.mode === 'new') {
            await saveArtifact({ type: 'risk_hazard', ...entryData.hazard }, hazardId, false);
        }

        // 3. Ensure Harm Exists
        let harmId = entryData.harm.id;
        if (entryData.harm.mode === 'new') {
            await saveArtifact({ type: 'risk_harm', ...entryData.harm }, harmId, false);
        }

        // 4. Create Traces: Cause -> Hazard
        const trace1 = {
            source_id: causeId,
            target_id: hazardId,
            type: 'causes',
            description: 'Cause leads to Hazard'
        };
        await fetch(`/api/artifacts/${projectName}/traces`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(trace1)
        });

        // 5. Create Traces: Hazard -> Harm
        const trace2 = {
            source_id: hazardId,
            target_id: harmId,
            type: 'causes', // Hazard causes Harm
            description: 'Hazard leads to Harm'
        };
        await fetch(`/api/artifacts/${projectName}/traces`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(trace2)
        });

        fetchArtifacts();
        setShowEntryModal(false);
    };

    const openModal = (type, artifact = null) => {
        setModalType(type);
        setEditingArtifact(artifact);
        setShowModal(true);
    };

    if (loading) return <div className="loading">Loading risk data...</div>;

    return (
        <div className="risk-view">
            <div className="view-header">
                {view === 'matrix' && (
                    <button className="add-icon-btn" onClick={() => setShowEntryModal(true)} title="Add Risk Entry">+</button>
                )}
                {view === 'hazards' && (
                    <button className="add-icon-btn" onClick={() => openModal('risk_hazard')} title="Add Hazardous Situation">+</button>
                )}
                {view === 'causes' && (
                    <button className="add-icon-btn" onClick={() => openModal('risk_cause')} title="Add Cause">+</button>
                )}
                {view === 'harms' && (
                    <button className="add-icon-btn" onClick={() => openModal('risk_harm')} title="Add Harm">+</button>
                )}

                <div className="header-text">
                    <h2>
                        {view === 'matrix' && 'Risk Matrix (CMT)'}
                        {view === 'hazards' && 'Hazardous Situations'}
                        {view === 'causes' && 'Causes'}
                        {view === 'harms' && 'Harms'}
                    </h2>
                </div>
            </div>

            {/* Tabs removed, view controlled via prop/route */}

            <div className="main-content">
                {view === 'matrix' && (
                    <div className="matrix-view">
                        <table className="cmt-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '50px' }}>Actions</th>
                                    <th>Cause (P1)</th>
                                    <th>Hazardous Situation (P2)</th>
                                    <th>Effect / Harm</th>
                                    <th>Mitigations</th>
                                </tr>
                            </thead>
                            <tbody>
                                {cmtData.length === 0 ? (
                                    <tr><td colSpan="5" className="empty-row">No risk entries defined.</td></tr>
                                ) : (
                                    cmtData.map((row, idx) => (
                                        <tr key={idx}>
                                            <td className="cell-actions">
                                                <div className="row-actions">
                                                    <button
                                                        className="row-action-btn"
                                                        onClick={() => alert('Edit feature to be implemented. (Would open wizard with this row pre-filled)')}
                                                        title="Edit Entry"
                                                    >
                                                        ✎
                                                    </button>
                                                    <button
                                                        className="row-action-btn delete-btn"
                                                        onClick={() => {
                                                            if (confirm('Are you sure you want to delete this risk entry? This will remove the trace links between these items.')) {
                                                                // TODO: Implement trace deletion logic
                                                                console.log('Delete requested for row:', row);
                                                            }
                                                        }}
                                                        title="Delete Entry"
                                                    >
                                                        🗑
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="cell-cause">
                                                {row.cause ? (
                                                    <div className="artifact-cell" onClick={() => openModal('risk_cause', row.cause)}>
                                                        <div className="cell-header">
                                                            <span className="id-tag">{row.cause.id.substring(0, 6)}</span>
                                                            <span className={`badge probability-${row.cause.probability?.toLowerCase()}`}>P1: {row.cause.probability || 'N/A'}</span>
                                                        </div>
                                                        <div className="cell-title">{row.cause.title}</div>
                                                    </div>
                                                ) : <span className="placeholder-text">No Cause</span>}
                                            </td>
                                            <td className="cell-hazard">
                                                {row.hazard ? (
                                                    <div className="artifact-cell" onClick={() => openModal('risk_hazard', row.hazard)}>
                                                        <div className="cell-header">
                                                            <span className="id-tag">{row.hazard.id.substring(0, 6)}</span>
                                                            {/* Show P2 if available, otherwise Severity */}
                                                            {row.hazard.p2 && <span className={`badge probability-${row.hazard.p2?.toLowerCase()}`}>P2: {row.hazard.p2}</span>}
                                                            <span className={`badge severity-${row.hazard.severity?.toLowerCase()}`}>Sev: {row.hazard.severity || 'N/A'}</span>
                                                        </div>
                                                        <div className="cell-title">{row.hazard.title}</div>
                                                    </div>
                                                ) : <span className="placeholder-text">No Hazard</span>}
                                            </td>
                                            <td className="cell-harm">
                                                {row.harm ? (
                                                    <div className="artifact-cell" onClick={() => openModal('risk_harm', row.harm)}>
                                                        <div className="cell-header">
                                                            <span className="id-tag">{row.harm.id.substring(0, 6)}</span>
                                                            <span className={`badge severity-${row.harm.severity?.toLowerCase()}`}>{row.harm.severity || 'N/A'}</span>
                                                        </div>
                                                        <div className="cell-title">{row.harm.title}</div>
                                                    </div>
                                                ) : <span className="placeholder-text">No Harm</span>}
                                            </td>
                                            <td className="cell-mitigations">
                                                <div className="mitigation-list">
                                                    {row.mitigations.map(req => (
                                                        <div key={req.id} className="mitigation-item">
                                                            <span className="req-id">{req.id.substring(0, 8)}</span>
                                                            <span className="req-title" title={req.title}>{req.title}</span>
                                                        </div>
                                                    ))}
                                                    {row.mitigations.length === 0 && <span className="empty-mitigations">No mitigations</span>}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {view === 'hazards' && (
                    <div className="tree-view">
                        {hazards.map(h => (
                            <RiskListItem key={h.id} artifact={h} type="risk_hazard" onEdit={openModal} />
                        ))}
                    </div>
                )}

                {view === 'causes' && (
                    <div className="tree-view">
                        {causes.map(c => (
                            <RiskListItem key={c.id} artifact={c} type="risk_cause" onEdit={openModal} />
                        ))}
                    </div>
                )}

                {view === 'harms' && (
                    <div className="tree-view">
                        {harms.map(h => (
                            <RiskListItem key={h.id} artifact={h} type="risk_harm" onEdit={openModal} />
                        ))}
                    </div>
                )}
            </div>

            {showEntryModal && (
                <RiskEntryModal
                    artifacts={artifacts}
                    config={config}
                    onSave={handleEntrySave}
                    onCancel={() => setShowEntryModal(false)}
                />
            )}

            {showModal && (
                <RiskFormModal
                    type={modalType}
                    editingArtifact={editingArtifact}
                    artifacts={artifacts}
                    config={config}
                    onSave={handleSave}
                    onCancel={() => { setShowModal(false); setEditingArtifact(null); }}
                />
            )}
        </div>
    );
}


function RiskListItem({ artifact, onEdit, type }) {
    return (
        <div className="tree-node">
            <div className="node-content">
                <div className="node-header" onClick={() => onEdit(type, artifact)}>
                    <div className="node-actions">
                        <button
                            className="edit-btn-inline"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(type, artifact);
                            }}
                            title="Edit"
                        >
                            ✎
                        </button>
                    </div>
                    <div className="node-info">
                        <div className="node-title-row">
                            <span className="node-id">{artifact.id.substring(0, 8)}</span>

                            {/* Badges */}
                            {artifact.severity && (
                                <span className={`node-category severity-${artifact.severity.toLowerCase()}`}>
                                    Sev: {artifact.severity}
                                </span>
                            )}
                            {artifact.p2 && (
                                <span className={`node-category probability-${artifact.p2.toLowerCase()}`}>
                                    P2: {artifact.p2}
                                </span>
                            )}
                            {artifact.probability && (
                                <span className={`node-category probability-${artifact.probability.toLowerCase()}`}>
                                    {type === 'risk_cause' ? 'P1: ' : ''}{artifact.probability}
                                </span>
                            )}

                            {/* Type/Category */}
                            {artifact.hazard_type && <span className="node-category">{artifact.hazard_type}</span>}
                            {artifact.category && <span className="node-category">{artifact.category}</span>}

                            <span className="node-title">{artifact.title}</span>
                        </div>

                        {artifact.description && (
                            <div className="node-description">{artifact.description}</div>
                        )}

                        {artifact.clinical_rationale && (
                            <div className="node-details">
                                <strong>Clinical Rationale:</strong> {artifact.clinical_rationale}
                            </div>
                        )}

                        {artifact.notes && (
                            <div className="node-details">
                                📝 {artifact.notes}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RiskView;
