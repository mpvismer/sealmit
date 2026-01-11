import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import './CommitView.css';

function CommitView() {
    const { projectName } = useParams();
    const navigate = useNavigate();
    const [projectData, setProjectData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [commitMessage, setCommitMessage] = useState('');
    const [committing, setCommitting] = useState(false);
    const [status, setStatus] = useState(null);

    useEffect(() => {
        fetch(`/api/projects/${projectName}`)
            .then(res => res.json())
            .then(data => {
                setProjectData(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Error fetching project:', err);
                setLoading(false);
            });
    }, [projectName]);

    const handleCommit = async (e) => {
        e.preventDefault();
        if (!commitMessage.trim()) return;

        setCommitting(true);
        setStatus(null);

        try {
            const res = await fetch(`/api/artifacts/${projectName}/commit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: commitMessage })
            });

            if (res.ok) {
                setStatus({ type: 'success', message: 'Changes committed successfully!' });
                setCommitMessage('');
                // Optionally redirect or refresh
            } else {
                const errData = await res.json();
                setStatus({ type: 'error', message: errData.detail || 'Failed to commit changes.' });
            }
        } catch (err) {
            console.error('Error committing:', err);
            setStatus({ type: 'error', message: 'An unexpected error occurred.' });
        } finally {
            setCommitting(false);
        }
    };

    if (loading) return <div>Loading project state...</div>;

    const artifactCount = Object.keys(projectData.artifacts).length;
    const traceCount = projectData.traces.length;

    return (
        <div className="commit-view">
            <h2>Commit Changes</h2>
            <p className="view-description">Save your current draft state to the project history.</p>

            <div className="commit-summary">
                <h3>Draft Summary</h3>
                <ul>
                    <li>Total Artifacts: {artifactCount}</li>
                    <li>Total Traces: {traceCount}</li>
                </ul>
            </div>

            <form onSubmit={handleCommit} className="commit-form">
                <div className="form-group">
                    <label htmlFor="commit-message">Commit Message</label>
                    <textarea
                        id="commit-message"
                        value={commitMessage}
                        onChange={e => setCommitMessage(e.target.value)}
                        placeholder="Describe your changes..."
                        required
                        rows={4}
                    />
                </div>

                {status && (
                    <div className={`status-msg ${status.type}`}>
                        {status.message}
                    </div>
                )}

                <div className="form-actions">
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={committing || !commitMessage.trim()}
                        style={{ width: '100%', padding: '12px', fontSize: '1rem' }}
                    >
                        {committing ? 'Committing...' : 'Commit to Repository'}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default CommitView;
