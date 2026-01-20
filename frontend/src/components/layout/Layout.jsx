import React from 'react';
import { Outlet } from 'react-router-dom';
import Assistant from '../ai/Assistant';
import './Layout.css';

function Layout() {
    return (
        <div className="app-container">
            <main className="app-content">
                <Outlet />
            </main>
            <Assistant />
        </div>
    );
}

export default Layout;

