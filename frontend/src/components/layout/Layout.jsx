import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import Assistant from '../ai/Assistant';
import './Layout.css';

function Layout() {
    const [showProfileMenu, setShowProfileMenu] = React.useState(false);

    return (
        <div className="app-container">
            <div className="user-profile-floating">
                <button
                    className="profile-icon"
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    title="User Menu"
                >
                    👤
                </button>
                {showProfileMenu && (
                    <div className="profile-menu">
                        <div className="profile-user-info">
                            <span className="user-name">Demo User</span>
                        </div>
                        <div className="profile-menu-divider"></div>
                        <Link
                            to="/"
                            className="profile-menu-item"
                            onClick={() => setShowProfileMenu(false)}
                        >
                            🔄 Change Project
                        </Link>
                    </div>
                )}
            </div>
            <main className="app-content">
                <Outlet />
            </main>
            <Assistant />
        </div>
    );
}

export default Layout;
