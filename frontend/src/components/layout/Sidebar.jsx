import React, { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { useConfig } from '../../contexts/ProjectContext';
import './Sidebar.css';

// Recursive component to render navigation items
const NavItem = ({ id, item, projectName }) => {
    const [expanded, setExpanded] = useState(true);
    const hasChildren = item.children && Object.keys(item.children).length > 0;
    const isGroup = item.type === 'group' || hasChildren;

    if (isGroup) {
        return (
            <li className="nav-tree-item nav-tree-group-item">
                <div className="nav-tree-parent" onClick={() => setExpanded(!expanded)}>
                    <button
                        className="nav-tree-toggle"
                        onClick={(e) => {
                            e.stopPropagation();
                            setExpanded(!expanded);
                        }}
                        aria-label={expanded ? `Collapse ${item.title}` : `Expand ${item.title}`}
                    >
                        {expanded ? '▼' : '▶'}
                    </button>
                    <span className="nav-tree-label">{item.title}</span>
                </div>
                {expanded && (
                    <ul className="nav-tree-group">
                        {Object.entries(item.children).map(([childId, child]) => (
                            <NavItem
                                key={childId}
                                id={childId}
                                item={child}
                                projectName={projectName}
                            />
                        ))}
                    </ul>
                )}
            </li>
        );
    }

    // Leaf node (Artifact View)
    return (
        <li className="nav-tree-item">
            <NavLink
                to={`/project/${projectName}/view/${id}`}
                className={({ isActive }) => `nav-tree-link ${isActive ? 'active' : ''}`}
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
                <ul className="nav-list">
                    <li className="nav-item">
                        <NavLink to={`/project/${projectName}`} end className={({ isActive }) => isActive ? 'active' : ''}>
                            Overview
                        </NavLink>
                    </li>

                    <li className="nav-divider"></li>

                    {/* Dynamic Tree */}
                    {Object.entries(navigation).map(([id, item]) => (
                        <NavItem key={id} id={id} item={item} projectName={projectName} />
                    ))}

                    <li className="nav-divider"></li>

                    <li className="nav-item">
                        <NavLink to={`/project/${projectName}/settings`} className={({ isActive }) => isActive ? 'active' : ''}>
                            Settings
                        </NavLink>
                    </li>
                </ul>
            </nav>
        </aside>
    );
};

export default Sidebar;
