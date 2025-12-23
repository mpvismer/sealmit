import React from 'react';
import TraceabilitySection from '../../components/TraceabilitySection';
import './RiskFormModal.css'; // Re-use modal styles

function RiskDetailsModal({
    artifact,
    onClose,
    projectName,
    artifacts,
    traces,
    onTraceAdded
}) {
    if (!artifact) return null;

    // Filter traces relevant to this artifact
    const linkedTraces = traces.filter(t => t.source_id === artifact.id || t.target_id === artifact.id);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>{artifact.type === 'risk_hazard' ? 'Hazard' : 'Cause'} Details</h3>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>
                <div className="modal-body">
                    <div className="detail-row">
                        <span className="detail-label">ID:</span>
                        <span className="detail-value">{artifact.id}</span>
                    </div>
                    <div className="detail-row">
                        <span className="detail-label">Title:</span>
                        <span className="detail-value">{artifact.title}</span>
                    </div>
                    <div className="detail-row">
                        <span className="detail-label">Description:</span>
                        <p className="detail-text">{artifact.description || 'No description'}</p>
                    </div>
                    {artifact.severity && (
                        <div className="detail-row">
                            <span className="detail-label">Severity:</span>
                            <span className={`badge ${artifact.severity.toLowerCase()}`}>{artifact.severity}</span>
                        </div>
                    )}
                    {artifact.probability && (
                        <div className="detail-row">
                            <span className="detail-label">Probability:</span>
                            <span className={`badge ${artifact.probability.toLowerCase()}`}>{artifact.probability}</span>
                        </div>
                    )}

                    <hr />

                    <div className="traces-list">
                        <h4>Linked Artifacts</h4>
                        {linkedTraces.length === 0 ? (
                            <p className="no-data">No links yet.</p>
                        ) : (
                            <ul>
                                {linkedTraces.map((t, idx) => {
                                    const otherId = t.source_id === artifact.id ? t.target_id : t.source_id;
                                    const otherArtifact = artifacts[otherId];
                                    const direction = t.source_id === artifact.id ? '->' : '<-';
                                    return (
                                        <li key={idx}>
                                            <span className="trace-type">{direction} {t.type}</span>
                                            : {otherArtifact ? otherArtifact.title : otherId}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>

                    <hr />

                    <TraceabilitySection
                        projectName={projectName}
                        sourceArtifactId={artifact.id}
                        artifacts={artifacts}
                        onTraceAdded={onTraceAdded}
                    />
                </div>
                <div className="modal-footer">
                    <button className="cancel-btn" onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}

export default RiskDetailsModal;
