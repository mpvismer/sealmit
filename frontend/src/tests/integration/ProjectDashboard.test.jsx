import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi } from 'vitest';
import ProjectDashboard from '../../pages/ProjectDashboard';

import React from 'react';

// Mock child components to avoid complex rendering and focus on dashboard structure
vi.mock('../../pages/RequirementsView', () => ({
    default: () => React.createElement('div', null, 'Requirements View')
}));
vi.mock('../../pages/RiskView', () => ({
    default: () => React.createElement('div', null, 'Risk View')
}));
vi.mock('../../pages/VerificationView', () => ({
    default: () => React.createElement('div', null, 'Verification View')
}));
vi.mock('../../pages/ProjectSettings', () => ({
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
                    levels: ['User', 'System'],
                    groupings: [
                        { id: 'l1', name: 'User', level: 1 },
                        { id: 'l2', name: 'System', level: 2 }
                    ]
                },
                artifacts: {},
                traces: []
            })
        });
    });

    test('renders dashboard and fetches project data', async () => {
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
});
