import React, { useState, useEffect } from 'react';
import { useParams, Routes, Route, Link, useLocation } from 'react-router-dom';
import './ProjectDashboard.css';

import RequirementsView from './RequirementsView';
import RiskView from './RiskView';
import VerificationView from './VerificationView';
import ProjectSettings from './ProjectSettings';

function ProjectDashboard() {
    const { projectName } = useParams();
    const [projectData, setProjectData] = useState(null);
    const [requirementsExpanded, setRequirementsExpanded] = useState(true);
    const location = useLocation();

    useEffect(() => {
        fetch(`/api/projects/${projectName}`)
            .then(res => res.json())
            .then(data => setProjectData(data))
            .catch(err => console.error('Error fetching project:', err));
    }, [projectName]);

    if (!projectData) return <div>Loading...</div>;

    // Normalize levels to ensure they have id, name, and description
    const levels = projectData.config.levels.map(l =>
        typeof l === 'string' ? { name: l, description: '', id: l } : l
    );

    // Check if we're on a requirements route
    const isRequirementsActive = location.pathname.includes('requirements');

    return (
        <div className="dashboard-container">
            <aside className="dashboard-sidebar">
                <h2 className="project-title">{projectName}</h2>
                <nav className="dashboard-nav">
                    <Link to={`/project/${projectName}`} className={location.pathname === `/project/${projectName}` ? 'active' : ''}>Overview</Link>

                    {/* Expandable Requirements Tree */}
                    <div className="nav-tree-item">
                        <div className={`nav-tree-parent ${isRequirementsActive ? 'active' : ''}`}>
                            <button
                                className="nav-tree-toggle"
                                onClick={() => setRequirementsExpanded(!requirementsExpanded)}
                                aria-label={requirementsExpanded ? 'Collapse requirements' : 'Expand requirements'}
                            >
                                {requirementsExpanded ? '▼' : '▶'}
                            </button>
                            <span className="nav-tree-label">Requirements</span>
                        </div>
                        {requirementsExpanded && (
                            <div className="nav-tree-children">
                                {/* Group groupings by level for nested display logic */}
                                {(() => {
                                    // Handle legacy 'levels' vs new 'groupings'
                                    const groupings = projectData.config.groupings || projectData.config.levels.map((l, idx) => ({
                                        name: typeof l === 'string' ? l : l.name,
                                        level: idx + 1
                                    }));

                                    // Group by level
                                    const byLevel = {};
                                    let maxLevel = 0;
                                    groupings.forEach(g => {
                                        const lvl = g.level || 1;
                                        if (!byLevel[lvl]) byLevel[lvl] = [];
                                        byLevel[lvl].push(g);
                                        if (lvl > maxLevel) maxLevel = lvl;
                                    });

                                    // Helper for recursive rendering if we had true parent-child config,
                                    // but here 'level 2' is conceptually under 'level 1'.
                                    // We will render them simply indented by level.

                                    return groupings.sort((a, b) => (a.level || 0) - (b.level || 0)).map(group => (
                                        <Link
                                            key={group.name}
                                            to={`/project/${projectName}/requirements/${encodeURIComponent(group.name)}`}
                                            className={`nav-tree-child ${location.pathname.includes(`/requirements/${encodeURIComponent(group.name)}`) ? 'active' : ''}`}
                                            style={{ paddingLeft: `${(group.level || 1) * 20}px` }}
                                        >
                                            <span className="group-level-indicator">{group.level}</span> {group.name}
                                        </Link>
                                    ));
                                })()}
                            </div>
                        )}
                    </div>

                    <Link to={`/project/${projectName}/risks`} className={location.pathname.includes('risks') ? 'active' : ''}>Risk Management</Link>
                    <Link to={`/project/${projectName}/verification`} className={location.pathname.includes('verification') ? 'active' : ''}>Verification</Link>
                    <Link to={`/project/${projectName}/settings`} className={location.pathname.includes('settings') ? 'active' : ''}>Settings</Link>
                </nav>
            </aside>
            <main className="dashboard-content">
                <Routes>
                    <Route index element={
                        <div className="overview-panel">
                            <h3>Project Overview</h3>
                            <p>Artifacts: {Object.keys(projectData.artifacts).length}</p>
                            <p>Traces: {projectData.traces.length}</p>
                            {/* Add commit history or recent activity here */}
                        </div>
                    } />
                    <Route path="requirements/:levelName" element={<RequirementsView />} />
                    <Route path="risks" element={<RiskView />} />
                    <Route path="verification" element={<VerificationView />} />
                    <Route path="settings" element={<ProjectSettings />} />
                </Routes>
            </main>
        </div>
    );
}

export default ProjectDashboard;
