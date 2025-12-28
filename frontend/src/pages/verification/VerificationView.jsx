import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './VerificationView.css';
import TracePicker from '../../components/common/TracePicker';
import TraceabilitySection from '../../components/TraceabilitySection';

function VerificationView() {
    const { projectName } = useParams();
    const [artifacts, setArtifacts] = useState({});
    const [config, setConfig] = useState(null);
    const [traces, setTraces] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [showForm, setShowForm] = useState(false);

    // Form State
    const [newActivity, setNewActivity] = useState({
        title: '',
        description: '',
        method: 'test',
        procedure: '',
        setup: '',
        configuration: '',
        category: '',
        trace_ids: []
    });

    // Result Form State
    const [showResultForm, setShowResultForm] = useState(null); // activityId being executed
    const [newResult, setNewResult] = useState({
        verdict: 'Pass',
        evidence: '',
        executed_by: 'User' // Placeholder for auth user
    });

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

    const handleSave = async (e) => {
        e.preventDefault();
        const payload = {
            type: 'verification_activity',
            title: newActivity.title,
            description: newActivity.description,
            method: newActivity.method,
            procedure: newActivity.procedure,
            setup: newActivity.setup,
            configuration: newActivity.configuration,
            category: newActivity.category,
            trace_ids: newActivity.trace_ids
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
                setShowForm(false);
                setEditingId(null);
                setNewActivity({
                    title: '',
                    description: '',
                    method: 'test',
                    procedure: '',
                    setup: '',
                    configuration: '',
                    category: '',
                    trace_ids: []
                });
                fetchArtifacts();
            }
        } catch (err) {
            console.error('Error saving verification activity:', err);
        }
    };

    const handleSaveResult = async (activityId) => {
        const payload = {
            type: 'verification_result',
            title: `Result for ${activityId}`,
            verdict: newResult.verdict,
            evidence: newResult.evidence,
            executed_by: newResult.executed_by
        };

        try {
            // 1. Create Result
            const res = await fetch(`/api/artifacts/${projectName}/artifacts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                const resultArtifact = await res.json();

                // 2. Create Trace (Result -> Activity)
                await fetch(`/api/projects/${projectName}/traces`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        source_id: resultArtifact.id,
                        target_id: activityId,
                        type: 'executes'
                    })
                });

                setShowResultForm(null);
                setNewResult({ verdict: 'Pass', evidence: '', executed_by: 'User' });
                fetchArtifacts(); // Refresh to show new result in list
            }
        } catch (err) {
            console.error('Error saving verification result:', err);
        }
    };

    const handleEdit = (activity) => {
        setNewActivity({
            title: activity.title,
            description: activity.description || '',
            method: activity.method,
            procedure: activity.procedure || '',
            setup: activity.setup || '',
            configuration: activity.configuration || '',
            category: activity.category || '',
            trace_ids: traces
                .filter(t => t.source_id === activity.id && artifacts[t.target_id]?.type === 'requirement')
                .map(t => t.target_id)
        });
        setEditingId(activity.id);
        setShowForm(true);
    };

    const handleCancel = () => {
        setShowForm(false);
        setEditingId(null);
        setNewActivity({
            title: '',
            description: '',
            method: 'test',
            procedure: '',
            setup: '',
            configuration: '',
            category: '',
            trace_ids: []
        });
    };

    const activities = Object.values(artifacts).filter(a => a.type === 'verification_activity');
    const results = Object.values(artifacts).filter(a => a.type === 'verification_result');

    const getResultsForActivity = (activityId) => {
        const executionTraces = traces.filter(t => t.target_id === activityId && t.type === 'executes');
        const resultIds = executionTraces.map(t => t.source_id);
        // Sort results by created_at (assuming newer is better, or string sort). Ideally sort by date.
        // For now just returning filters.
        return results.filter(r => resultIds.includes(r.id)).reverse(); // Show newest first if array order is chronological
    };

    const getLatestVerdict = (activityId) => {
        const actResults = getResultsForActivity(activityId);
        if (actResults.length === 0) return 'Pending';
        // If we reversed, first is latest
        return actResults[0].verdict;
    };

    if (loading) return <div>Loading verification activities...</div>;

    return (
        <div className="verification-view">
            <div className="view-header">
                <div>
                    <h2 title="Define and track verification methods and test procedures">Verification Activities</h2>
                </div>
                <button className="add-btn" onClick={() => {
                    if (showForm) handleCancel();
                    else setShowForm(true);
                }}>
                    {showForm ? 'Cancel' : 'Add Activity'}
                </button>
            </div>

            {showForm && (
                <form onSubmit={handleSave} className="add-form">
                    <h3>{editingId ? 'Edit Verification Activity' : 'New Verification Activity'}</h3>
                    <div className="form-group">
                        <label>Title</label>
                        <input
                            value={newActivity.title}
                            onChange={e => setNewActivity({ ...newActivity, title: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label>Method</label>
                            <select
                                value={newActivity.method}
                                onChange={e => setNewActivity({ ...newActivity, method: e.target.value })}
                            >
                                <option value="test">Test</option>
                                <option value="analysis">Analysis</option>
                                <option value="review">Review</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Category</label>
                            <select
                                value={newActivity.category}
                                onChange={e => setNewActivity({ ...newActivity, category: e.target.value })}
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
                            value={newActivity.description}
                            onChange={e => setNewActivity({ ...newActivity, description: e.target.value })}
                            rows={3}
                        />
                    </div>

                    <div className="form-group">
                        <label>Procedure</label>
                        <textarea
                            value={newActivity.procedure}
                            onChange={e => setNewActivity({ ...newActivity, procedure: e.target.value })}
                            placeholder="Step-by-step procedure..."
                            rows={3}
                        />
                    </div>

                    <div className="form-group">
                        <label>Setup</label>
                        <textarea
                            value={newActivity.setup}
                            onChange={e => setNewActivity({ ...newActivity, setup: e.target.value })}
                            placeholder="Test setup and prerequisites..."
                            rows={2}
                        />
                    </div>

                    <div className="form-group">
                        <label>Configuration</label>
                        <textarea
                            value={newActivity.configuration}
                            onChange={e => setNewActivity({ ...newActivity, configuration: e.target.value })}
                            placeholder="Hardware/Software configuration..."
                            rows={2}
                        />
                    </div>

                    <div className="form-group">
                        <TracePicker
                            artifacts={artifacts}
                            selectedIds={newActivity.trace_ids || []}
                            onAdd={(id) => setNewActivity(prev => ({ ...prev, trace_ids: [...(prev.trace_ids || []), id] }))}
                            onRemove={(id) => setNewActivity(prev => ({ ...prev, trace_ids: (prev.trace_ids || []).filter(tid => tid !== id) }))}
                            allowedTypes={['requirement']}
                            label="Verifies Requirements"
                        />
                    </div>

                    <button type="submit" className="submit-btn">
                        {editingId ? 'Update Activity' : 'Save Activity'}
                    </button>
                </form>
            )}

            <div className="cards-grid">
                {activities.map(activity => (
                    <div key={activity.id} className="verification-card">
                        <div className="card-header">
                            <div className="header-badges">
                                <span className="id-badge">{activity.id.substring(0, 6)}</span>
                                <span className={`method-badge ${activity.method}`}>{activity.method}</span>
                                {activity.category && <span className="category-badge">{activity.category}</span>}
                                <span className={`status-badge ${getLatestVerdict(activity.id).toLowerCase()}`}>
                                    {getLatestVerdict(activity.id)}
                                </span>
                            </div>
                            <button className="icon-btn edit-icon" onClick={() => handleEdit(activity)} title="Edit">✎</button>
                        </div>
                        <h3>{activity.title}</h3>
                        <p>{activity.description}</p>

                        <div className="activity-details-grid">
                            {activity.procedure && (
                                <div className="activity-section">
                                    <strong>Procedure:</strong>
                                    <p>{activity.procedure}</p>
                                </div>
                            )}
                            {activity.setup && (
                                <div className="activity-section">
                                    <strong>Setup:</strong>
                                    <p>{activity.setup}</p>
                                </div>
                            )}
                            {activity.configuration && (
                                <div className="activity-section">
                                    <strong>Configuration:</strong>
                                    <p>{activity.configuration}</p>
                                </div>
                            )}
                        </div>

                        <div className="traceability-container">
                            <TraceabilitySection
                                projectName={projectName}
                                sourceId={activity.id}
                                artifacts={artifacts}
                                traces={traces}
                                onTraceAdded={fetchArtifacts}
                                linkTypes={['verifies']}
                                targetTypes={['requirement']}
                            />
                        </div>

                        <div className="execution-history">
                            <h4>Execution History</h4>
                            <ul className="results-list">
                                {getResultsForActivity(activity.id).map(res => (
                                    <li key={res.id} className={`result-item ${res.verdict.toLowerCase()}`}>
                                        <strong>{res.verdict}</strong> - {res.evidence}
                                        <span className="meta">by {res.executed_by}</span>
                                    </li>
                                ))}
                            </ul>

                            {showResultForm === activity.id ? (
                                <div className="result-form">
                                    <h5>Add Result</h5>
                                    <select
                                        value={newResult.verdict}
                                        onChange={e => setNewResult({ ...newResult, verdict: e.target.value })}
                                    >
                                        <option value="Pass">Pass</option>
                                        <option value="Fail">Fail</option>
                                        <option value="Inconclusive">Inconclusive</option>
                                    </select>
                                    <input
                                        placeholder="Evidence / Notes"
                                        value={newResult.evidence}
                                        onChange={e => setNewResult({ ...newResult, evidence: e.target.value })}
                                    />
                                    <div className="form-actions">
                                        <button onClick={() => handleSaveResult(activity.id)} className="save-btn small">Save</button>
                                        <button onClick={() => setShowResultForm(null)} className="cancel-btn small">Cancel</button>
                                    </div>
                                </div>
                            ) : (
                                <button className="add-result-btn" onClick={() => setShowResultForm(activity.id)}>
                                    + Run Activity
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default VerificationView;
