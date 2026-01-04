import React, { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { useConfig } from '../../contexts/ProjectContext';
import './Sidebar.css';

// Recursive component to render navigation items
const NavItem = ({ id, item, projectName, depth = 0 }) => {
    const [expanded, setExpanded] = useState(true);
    const hasChildren = item.children && Object.keys(item.children).length > 0;

    // If it's a group or has children, render as expandable
    if (item.type === 'group' || hasChildren) {
        return (
            <div className="nav-tree-item">
                <div className="nav-tree-parent" style={{ paddingLeft: `${depth * 10}px` }}>
                    <button
                        className="nav-tree-toggle"
                        onClick={() => setExpanded(!expanded)}
                        aria-label={expanded ? `Collapse ${item.title}` : `Expand ${item.title}`}
                    >
                        {expanded ? '▼' : '▶'}
                    </button>
                    <span className="nav-tree-label">{item.title}</span>
                </div>
                {expanded && (
                    <ul className="nav-tree-root">
                        {Object.entries(item.children).map(([childId, child]) => (
                            <NavItem
                                key={childId}
                                id={childId}
                                item={child}
                                projectName={projectName}
                                depth={depth + 1}
                            />
                        ))}
                    </ul>
                )}
            </div>
        );
    }

    // Leaf node (Artifact View)
    return (
        <li className="nav-tree-item">
            <NavLink
                to={`/project/${projectName}/view/${id}`}
                className={({ isActive }) => `nav-tree-link ${isActive ? 'active' : ''}`}
                style={{ paddingLeft: `${depth * 10 + 20}px` }}
            >
                {item.title}
            </NavLink>
        </li>
    );
};

const Sidebar = () => {
    const { projectName } = useParams();
    const config = useConfig();
    const navigation = config.project_navigation || {};

    return (
        <aside className="dashboard-sidebar">
            <h2 className="project-title">{config.name || projectName}</h2>
            <nav className="dashboard-nav">
                <NavLink to={`/project/${projectName}`} end className={({ isActive }) => isActive ? 'active' : ''}>
                    Overview
                </NavLink>

                {Object.entries(navigation).map(([id, item]) => (
                    <NavItem key={id} id={id} item={item} projectName={projectName} />
                ))}

                <NavLink to={`/project/${projectName}/settings`} className={({ isActive }) => isActive ? 'active' : ''}>
                    Settings
                </NavLink>
            </nav>
        </aside>
    );
};

export default Sidebar;
