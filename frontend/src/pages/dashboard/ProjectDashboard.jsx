import React, { useState, useEffect } from 'react';
import { useParams, Routes, Route, Link, useLocation } from 'react-router-dom';
import './ProjectDashboard.css';

import RequirementsView from '../requirements/RequirementsView';
import RiskView from '../risks/RiskView';
import VerificationView from '../verification/VerificationView';
import ProjectSettings from '../settings/ProjectSettings';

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

    // Normalize levels logic
    const rawLevels = projectData.config.levels || projectData.config.groupings || [];
    let normalizedLevels = rawLevels.map((l, idx) => {
        if (typeof l === 'string') {
            return { name: l, description: '', id: `lvl_${idx}`, parent_id: idx > 0 ? `lvl_${idx - 1}` : null };
        }
        return { ...l, parent_id: l.parent_id !== undefined ? l.parent_id : null };
    });

    // Compute depth for indentation
    const getDepth = (lvl, all, visited = new Set()) => {
        if (!lvl.parent_id) return 1;
        if (visited.has(lvl.id)) return 999;
        visited.add(lvl.id);
        const parent = all.find(p => p.id === lvl.parent_id);
        return parent ? 1 + getDepth(parent, all, visited) : 1;
    };

    normalizedLevels = normalizedLevels.map(l => ({
        ...l,
        depth: getDepth(l, normalizedLevels)
    }));

    // Sort: topological-ish. Group by parent hierarchy? 
    // Just sort by depth and then by name works for visual indentation if we render flat list with indentation
    normalizedLevels.sort((a, b) => a.depth - b.depth);

    // Build recursive tree for rendering
    const buildLevelTree = (levels) => {
        const roots = levels.filter(l => !l.parent_id || !levels.find(p => p.id === l.parent_id));
        const getChildren = (parentId) => levels.filter(l => l.parent_id === parentId);
        return { roots, getChildren };
    };

    const { roots, getChildren } = buildLevelTree(normalizedLevels);

    // Recursive render helper
    // Recursive render helper
    const renderLevelNode = (level) => {
        const children = getChildren(level.id);
        const isActive = location.pathname.includes(`/requirements/${encodeURIComponent(level.name)}`);
        const hasChildren = children.length > 0;

        return (
            <li key={level.id} className="nav-tree-item">
                <Link
                    to={`/project/${projectName}/requirements/${encodeURIComponent(level.name)}`}
                    className={`nav-tree-link ${isActive ? 'active' : ''}`}
                >
                    {level.name}
                </Link>
                {hasChildren && (
                    <ul className="nav-tree-group">
                        {children.map(child => renderLevelNode(child))}
                    </ul>
                )}
            </li>
        );
    };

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
                            <ul className="nav-tree-root">
                                {roots.map(root => renderLevelNode(root))}
                            </ul>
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
