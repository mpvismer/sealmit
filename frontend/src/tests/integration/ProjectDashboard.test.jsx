import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi } from 'vitest';
import ProjectDashboard from '../../pages/dashboard/ProjectDashboard';
import React from 'react';

// Mock child components to avoid complex rendering and focus on dashboard structure
vi.mock('../../pages/requirements/RequirementsView', () => ({
    default: () => React.createElement('div', null, 'Requirements View')
}));
vi.mock('../../pages/risks/RiskView', () => ({
    default: () => React.createElement('div', null, 'Risk View')
}));
vi.mock('../../pages/verification/VerificationView', () => ({
    default: () => React.createElement('div', null, 'Verification View')
}));
vi.mock('../../pages/settings/ProjectSettings', () => ({
    default: () => React.createElement('div', null, 'Settings View')
}));

global.fetch = vi.fn();

describe('ProjectDashboard Integration', () => {
    beforeEach(() => {
        fetch.mockClear();
        fetch.mockResolvedValue({
            ok: true,
            json: () => Promise.resolve({
                config: {
                    name: 'TestProject',
                    levels: [
                        { id: 'l1', name: 'User', parent_id: null },
                        { id: 'l2', name: 'System', parent_id: 'l1' }
                    ],
                    categories: {},
                    settings: {}
                },
                artifacts: {},
                traces: []
            })
        });
    });

    test('renders dashboard and fetches project data with hierarchical levels', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProject']}>
                <Routes>
                    <Route path="/project/:projectName/*" element={<ProjectDashboard />} />
                </Routes>
            </MemoryRouter>
        );

        // Initial loading state
        expect(screen.getByText('Loading...')).toBeInTheDocument();

        // Wait for data load
        await waitFor(() => {
            expect(screen.getByText('TestProject')).toBeInTheDocument();
        });

        // Verify navigation links
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Requirements')).toBeInTheDocument();

        // Use regex for flexible matching if indentation adds extra chars or structure changes
        // But getByText should work for the name itself
        expect(screen.getByText('User')).toBeInTheDocument();
        expect(screen.getByText('System')).toBeInTheDocument();

        expect(screen.getByText('Risk Management')).toBeInTheDocument();
    });

    test('navigates to requirements view', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProject/requirements/User']}>
                <Routes>
                    <Route path="/project/:projectName/*" element={<ProjectDashboard />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText('Requirements View')).toBeInTheDocument();
        });
    });

    test('navigates to settings view', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProject/settings']}>
                <Routes>
                    <Route path="/project/:projectName/*" element={<ProjectDashboard />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText('Settings View')).toBeInTheDocument();
        });
    });

    test('handles legacy project data (string levels)', async () => {
        fetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve({
                config: {
                    name: 'LegacyProject',
                    levels: ['User', 'System'] // Old string format
                },
                artifacts: {},
                traces: []
            })
        });

        render(
            <MemoryRouter initialEntries={['/project/LegacyProject']}>
                <Routes>
                    <Route path="/project/:projectName/*" element={<ProjectDashboard />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText('LegacyProject')).toBeInTheDocument();
        });

        expect(screen.getByText('User')).toBeInTheDocument();
        expect(screen.getByText('System')).toBeInTheDocument();
    });

    test('handles project with empty levels', async () => {
        fetch.mockResolvedValueOnce({
            ok: true,
            json: () => Promise.resolve({
                config: {
                    name: 'EmptyProject',
                    levels: []
                },
                artifacts: {},
                traces: []
            })
        });

        render(
            <MemoryRouter initialEntries={['/project/EmptyProject']}>
                <Routes>
                    <Route path="/project/:projectName/*" element={<ProjectDashboard />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText('EmptyProject')).toBeInTheDocument();
        });

        // Should render without crashing
        expect(screen.getByText('Overview')).toBeInTheDocument();
    });
});
