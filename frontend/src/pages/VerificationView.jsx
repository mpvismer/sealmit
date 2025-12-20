import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './VerificationView.css';

function VerificationView() {
    const { projectName } = useParams();
    const [artifacts, setArtifacts] = useState({});
    const [config, setConfig] = useState(null);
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
        passed: false,
        category: ''
    });

    const fetchArtifacts = () => {
        setLoading(true);
        fetch(`/api/projects/${projectName}`)
            .then(res => res.json())
            .then(data => {
                setArtifacts(data.artifacts);
                setConfig(data.config);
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
            passed: newActivity.passed,
            category: newActivity.category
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
                    passed: false,
                    category: ''
                });
                fetchArtifacts();
            }
        } catch (err) {
            console.error('Error saving verification activity:', err);
        }
    };

    const handleEdit = (activity) => {
        setNewActivity({
            title: activity.title,
            description: activity.description || '',
            method: activity.method,
            procedure: activity.procedure || '',
            setup: activity.setup || '',
            passed: activity.passed || false,
            category: activity.category || ''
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
            passed: false,
            category: ''
        });
    };

    const activities = Object.values(artifacts).filter(a => a.type === 'verification_activity');

    if (loading) return <div>Loading verification activities...</div>;

    return (
        <div className="verification-view">
            <div className="view-header">
                <div className="header-left">
                    <h2>Verification Activities</h2>
                    <p className="view-description">Define and track verification methods and test procedures</p>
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
                        <label className="checkbox-label">
                            <input
                                type="checkbox"
                                checked={newActivity.passed}
                                onChange={e => setNewActivity({ ...newActivity, passed: e.target.checked })}
                            />
                            <span>Passed</span>
                        </label>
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
                                <span className={`status-badge ${activity.passed ? 'passed' : 'pending'}`}>
                                    {activity.passed ? 'Passed' : 'Pending'}
                                </span>
                            </div>
                            <button className="icon-btn edit-icon" onClick={() => handleEdit(activity)} title="Edit">✎</button>
                        </div>
                        <h3>{activity.title}</h3>
                        <p>{activity.description}</p>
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
                    </div>
                ))}
            </div>
        </div>
    );
}

export default VerificationView;
