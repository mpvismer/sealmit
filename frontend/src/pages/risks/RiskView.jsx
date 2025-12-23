import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './RiskView.css';
import RiskDetailsModal from './RiskDetailsModal';

function RiskView() {
    const { projectName } = useParams();
    const [artifacts, setArtifacts] = useState({});
    const [config, setConfig] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editingHazardId, setEditingHazardId] = useState(null);
    const [editingCauseId, setEditingCauseId] = useState(null);
    const [showHazardForm, setShowHazardForm] = useState(false);
    const [showCauseForm, setShowCauseForm] = useState(false);
    const [traces, setTraces] = useState([]);
    const [selectedArtifact, setSelectedArtifact] = useState(null);

    // Form States
    const [newHazard, setNewHazard] = useState({ title: '', description: '', severity: 'Medium', category: '' });
    const [newCause, setNewCause] = useState({ title: '', description: '', probability: 'Medium', category: '' });

    const fetchArtifacts = () => {
        setLoading(true);
        fetch(`/api/projects/${projectName}`)
            .then(res => res.json())
            .then(data => {
                setArtifacts(data.artifacts);
                setConfig(data.config);
                // Ensure traces are stored if returned, or we need to handle them. 
                // Currently RiskView doesn't use traces state, I should add it.
                if (data.traces) setTraces(data.traces);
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

    const saveArtifact = async (type, data, id = null) => {
        const payload = { type, ...data };
        try {
            const url = id
                ? `/api/artifacts/${projectName}/artifacts/${id}`
                : `/api/artifacts/${projectName}/artifacts`;

            const method = id ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(id ? { ...payload, id } : payload)
            });

            if (res.ok) {
                fetchArtifacts();
                return true;
            }
        } catch (err) {
            console.error('Error saving artifact:', err);
        }
        return false;
    };

    const handleSaveHazard = async (e) => {
        e.preventDefault();
        if (await saveArtifact('risk_hazard', newHazard, editingHazardId)) {
            setShowHazardForm(false);
            setEditingHazardId(null);
            setNewHazard({ title: '', description: '', severity: 'Medium', category: '' });
        }
    };

    const handleSaveCause = async (e) => {
        e.preventDefault();
        if (await saveArtifact('risk_cause', newCause, editingCauseId)) {
            setShowCauseForm(false);
            setEditingCauseId(null);
            setNewCause({ title: '', description: '', probability: 'Medium', category: '' });
        }
    };

    const handleEditHazard = (h) => {
        setNewHazard({
            title: h.title,
            description: h.description || '',
            severity: h.severity,
            category: h.category || ''
        });
        setEditingHazardId(h.id);
        setShowHazardForm(true);
    };

    const handleEditCause = (c) => {
        setNewCause({
            title: c.title,
            description: c.description || '',
            probability: c.probability,
            category: c.category || ''
        });
        setEditingCauseId(c.id);
        setShowCauseForm(true);
    };

    const handleCancelHazard = () => {
        setShowHazardForm(false);
        setEditingHazardId(null);
        setNewHazard({ title: '', description: '', severity: 'Medium', category: '' });
    };

    const handleCancelCause = () => {
        setShowCauseForm(false);
        setEditingCauseId(null);
        setNewCause({ title: '', description: '', probability: 'Medium', category: '' });
    };

    const hazards = Object.values(artifacts).filter(a => a.type === 'risk_hazard');
    const causes = Object.values(artifacts).filter(a => a.type === 'risk_cause');

    if (loading) return <div>Loading risks...</div>;

    return (
        <div className="risk-view">
            <div className="risk-section">
                <div className="section-header">
                    <div className="header-left">
                        <h2>Hazards</h2>
                        <p className="section-description">Identify potential hazards and their severity</p>
                    </div>
                    <button className="add-btn" onClick={() => {
                        if (showHazardForm) handleCancelHazard();
                        else setShowHazardForm(true);
                    }}>
                        {showHazardForm ? 'Cancel' : 'Add Hazard'}
                    </button>
                </div>

                {showHazardForm && (
                    <form onSubmit={handleSaveHazard} className="add-form">
                        <h3>{editingHazardId ? 'Edit Hazard' : 'New Hazard'}</h3>
                        <div className="form-group">
                            <label>Title</label>
                            <input
                                value={newHazard.title}
                                onChange={e => setNewHazard({ ...newHazard, title: e.target.value })}
                                required
                            />
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Severity</label>
                                <select
                                    value={newHazard.severity}
                                    onChange={e => setNewHazard({ ...newHazard, severity: e.target.value })}
                                >
                                    <option value="High">High</option>
                                    <option value="Medium">Medium</option>
                                    <option value="Low">Low</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Category</label>
                                <select
                                    value={newHazard.category}
                                    onChange={e => setNewHazard({ ...newHazard, category: e.target.value })}
                                >
                                    <option value="">Select Category...</option>
                                    {(config?.categories?.['risk_hazard'] || []).map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Description</label>
                            <textarea
                                value={newHazard.description}
                                onChange={e => setNewHazard({ ...newHazard, description: e.target.value })}
                                rows={3}
                            />
                        </div>
                        <button type="submit" className="submit-btn">{editingHazardId ? 'Update Hazard' : 'Save Hazard'}</button>
                    </form>
                )}

                <div className="cards-grid">
                    {hazards.map(h => (
                        <div key={h.id} className="risk-card hazard" onClick={() => setSelectedArtifact(h)} style={{ cursor: 'pointer' }}>
                            <div className="card-header">
                                <span className="id-badge">{h.id.substring(0, 6)}</span>
                                <div className="card-actions">
                                    <span className={`severity-badge ${h.severity.toLowerCase()}`}>{h.severity}</span>
                                    {h.category && <span className="category-badge">{h.category}</span>}
                                    <button className="icon-btn edit-icon" onClick={(e) => { e.stopPropagation(); handleEditHazard(h); }} title="Edit">✎</button>
                                </div>
                            </div>
                            <h3>{h.title}</h3>
                            <p>{h.description}</p>
                        </div>
                    ))}
                </div>
            </div>

            <div className="risk-section">
                <div className="section-header">
                    <div className="header-left">
                        <h2>Causes</h2>
                        <p className="section-description">Define root causes and their probability</p>
                    </div>
                    <button className="add-btn" onClick={() => {
                        if (showCauseForm) handleCancelCause();
                        else setShowCauseForm(true);
                    }}>
                        {showCauseForm ? 'Cancel' : 'Add Cause'}
                    </button>
                </div>

                {showCauseForm && (
                    <form onSubmit={handleSaveCause} className="add-form">
                        <h3>{editingCauseId ? 'Edit Cause' : 'New Cause'}</h3>
                        <div className="form-group">
                            <label>Title</label>
                            <input
                                value={newCause.title}
                                onChange={e => setNewCause({ ...newCause, title: e.target.value })}
                                required
                            />
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Probability</label>
                                <select
                                    value={newCause.probability}
                                    onChange={e => setNewCause({ ...newCause, probability: e.target.value })}
                                >
                                    <option value="High">High</option>
                                    <option value="Medium">Medium</option>
                                    <option value="Low">Low</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Category</label>
                                <select
                                    value={newCause.category}
                                    onChange={e => setNewCause({ ...newCause, category: e.target.value })}
                                >
                                    <option value="">Select Category...</option>
                                    {(config?.categories?.['risk_cause'] || []).map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Description</label>
                            <textarea
                                value={newCause.description}
                                onChange={e => setNewCause({ ...newCause, description: e.target.value })}
                                rows={3}
                            />
                        </div>
                        <button type="submit" className="submit-btn">{editingCauseId ? 'Update Cause' : 'Save Cause'}</button>
                    </form>
                )}

                <div className="cards-grid">
                    {causes.map(c => (
                        <div key={c.id} className="risk-card cause" onClick={() => setSelectedArtifact(c)} style={{ cursor: 'pointer' }}>
                            <div className="card-header">
                                <span className="id-badge">{c.id.substring(0, 6)}</span>
                                <div className="card-actions">
                                    <span className={`probability-badge ${c.probability.toLowerCase()}`}>{c.probability}</span>
                                    {c.category && <span className="category-badge">{c.category}</span>}
                                    <button className="icon-btn edit-icon" onClick={(e) => { e.stopPropagation(); handleEditCause(c); }} title="Edit">✎</button>
                                </div>
                            </div>
                            <h3>{c.title}</h3>
                            <p>{c.description}</p>
                        </div>
                    ))}
                </div>
                {selectedArtifact && (
                    <RiskDetailsModal
                        artifact={selectedArtifact}
                        onClose={() => setSelectedArtifact(null)}
                        projectName={projectName}
                        artifacts={artifacts}
                        traces={traces}
                        onTraceAdded={fetchArtifacts}
                    />
                )}
            </div>
        </div>
    );
}

export default RiskView;
