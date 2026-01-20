import React, { useState } from 'react';
import { NavLink, Link, useParams } from 'react-router-dom';
import { useConfig } from '../../contexts/ProjectContext';
import './Sidebar.css';

// Recursive component to render navigation items
const NavItem = ({ id, item, projectName }) => {
    const [expanded, setExpanded] = useState(true);
    const hasChildren = item.children && Object.keys(item.children).length > 0;
    // Only treat as pure group if type is explicitly 'group' (not a real artifact type)
    const isPureGroup = item.type === 'group';
    // Has a real artifact type (not 'group')
    const hasArtifactType = item.type && item.type !== 'group';

    // Case 1: Pure group (only a container, not clickable)
    if (isPureGroup) {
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
                {expanded && hasChildren && (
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

    // Case 2: Has artifact type AND has children (hybrid - clickable with expandable children)
    if (hasArtifactType && hasChildren) {
        return (
            <li className="nav-tree-item nav-tree-hybrid-item">
                <div className="nav-tree-parent">
                    <button
                        className="nav-tree-toggle"
                        onClick={() => setExpanded(!expanded)}
                        aria-label={expanded ? `Collapse ${item.title}` : `Expand ${item.title}`}
                    >
                        {expanded ? '▼' : '▶'}
                    </button>
                    <NavLink
                        to={`/project/${projectName}/view/${id}`}
                        className={({ isActive }) => `nav-tree-link ${isActive ? 'active' : ''}`}
                    >
                        {item.title}
                    </NavLink>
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

    // Case 3: Leaf node (only artifact type, no children)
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
    const [showProfileMenu, setShowProfileMenu] = useState(false);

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

            {/* User Profile Section */}
            <div className="sidebar-user-section">
                <button
                    className="profile-toggle"
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    title="User Menu"
                >
                    <span className="profile-icon-emoji">👤</span>
                    <span className="profile-user-name">Demo User</span>
                </button>
                {showProfileMenu && (
                    <div className="profile-dropdown">
                        <Link
                            to="/"
                            className="profile-dropdown-item"
                            onClick={() => setShowProfileMenu(false)}
                        >
                            🔄 Change Project
                        </Link>
                    </div>
                )}
            </div>
        </aside>
    );
};

export default Sidebar;

