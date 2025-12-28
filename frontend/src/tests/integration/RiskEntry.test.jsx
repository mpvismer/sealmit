import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { createMemoryRouter, RouterProvider, createRoutesFromElements, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RiskView from '../../pages/risks/RiskView';

// Mock Fetch
global.fetch = vi.fn();

const mockArtifacts = {
    'HAZ-001': { id: 'HAZ-001', type: 'risk_hazard', title: 'Test Hazard', severity: 'High', p2: 'Low' },
    'CAUSE-001': { id: 'CAUSE-001', type: 'risk_cause', title: 'Test Cause', probability: 'Medium' },
    'HARM-001': { id: 'HARM-001', type: 'risk_harm', title: 'Test Harm', severity: 'Critical' }
};

const mockConfig = {
    hazard_types: ['Electrical', 'Mechanical']
};

const mockTraces = [
    { source_id: 'CAUSE-001', target_id: 'HAZ-001', type: 'causes' },
    { source_id: 'HAZ-001', target_id: 'HARM-001', type: 'causes' }
];

describe('Risk Matrix and Entry Flow', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default Mock (Safe Fallback)
        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                artifacts: mockArtifacts,
                config: mockConfig,
                traces: mockTraces
            })
        });
    });

    it('Renders Risk Matrix with Harms and P2', async () => {
        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks" element={<RiskView view="matrix" />} />
            ),
            { initialEntries: ['/project/TestProj/risks'] }
        );

        render(<RouterProvider router={router} />);

        await waitFor(() => screen.findByText('Risk Matrix (CMT)'));

        // Check Headers
        expect(screen.getByText('Actions')).toBeInTheDocument();
        expect(screen.getByText('Hazardous Situation (P2)')).toBeInTheDocument();
        expect(screen.getByText('Cause (P1)')).toBeInTheDocument();
        expect(screen.getByText('Effect / Harm')).toBeInTheDocument();

        // Check content
        expect(screen.getByText('Test Hazard')).toBeInTheDocument();
        expect(screen.getByText('Test Cause')).toBeInTheDocument();
        expect(screen.getByText('Test Harm')).toBeInTheDocument();

        // Check Badges
        expect(screen.getByText('P2: Low')).toBeInTheDocument();
        expect(screen.getByText('P1: Medium')).toBeInTheDocument();
    });

    it('Allows adding a new Risk Entry', async () => {
        // Setup robust mock BEFORE render to catch all calls including initial load and subsequent saves
        fetch.mockImplementation(async (url) => {
            // Project Data (RiskView Initial Load & Refresh)
            if (url.includes('/api/projects/TestProj')) {
                return {
                    ok: true,
                    json: async () => ({
                        artifacts: mockArtifacts,
                        config: mockConfig,
                        traces: mockTraces
                    })
                };
            }

            // Traces
            if (url.includes('/traces')) {
                return { ok: true, json: async () => ({}) };
            }

            // Artifact Create/Update
            // This fallback is only safe if it's NOT a project fetch
            // Using a generic ID response for artifact endpoints
            return { ok: true, json: async () => ({ id: 'NEW-ID' }) };
        });

        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks" element={<RiskView view="matrix" />} />
            ),
            { initialEntries: ['/project/TestProj/risks'] }
        );

        render(<RouterProvider router={router} />);

        await waitFor(() => screen.findByText('Risk Matrix (CMT)'));

        // 1. Open Entry Modal
        fireEvent.click(screen.getByTitle('Add Risk Entry'));
        expect(screen.getByText('Step 1: Cause (P1)')).toBeInTheDocument();

        // 2. Fill Cause
        fireEvent.change(screen.getByDisplayValue(''), { target: { value: 'New Cause' } }); // Title
        fireEvent.click(screen.getByText('Next'));

        // 3. Fill Hazard
        expect(screen.getByText('Step 2: Hazardous Situation (P2)')).toBeInTheDocument();
        fireEvent.change(screen.getAllByDisplayValue('')[0], { target: { value: 'New Hazard' } }); // Title
        fireEvent.click(screen.getByText('Next'));

        // 4. Fill Harm
        expect(screen.getByText('Step 3: Effect / Harm')).toBeInTheDocument();
        fireEvent.change(screen.getAllByDisplayValue('')[0], { target: { value: 'New Harm' } }); // Title

        // 5. Save
        const saveBtn = screen.getByText('Save Entry');
        fireEvent.click(saveBtn);

        // Verify Calls
        // We expect 3 artifact creations (PUT because ID is pre-generated) and 2 trace creations (POST)
        await waitFor(() => {
            // Check for Cause creation
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining('/artifacts/'), // Matches /api/artifacts/.../artifacts/ID
                expect.objectContaining({ method: 'PUT', body: expect.stringContaining('risk_cause') })
            );
            // Check for Hazard creation
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining('/artifacts/'),
                expect.objectContaining({ method: 'PUT', body: expect.stringContaining('risk_hazard') })
            );
            // Check for Harm creation
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining('/artifacts/'),
                expect.objectContaining({ method: 'PUT', body: expect.stringContaining('risk_harm') })
            );
            // Check for Trace creation (Cause->Haz)
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining('/traces'),
                expect.objectContaining({ method: 'POST', body: expect.stringContaining('causes') })
            );
        });
    });
});
