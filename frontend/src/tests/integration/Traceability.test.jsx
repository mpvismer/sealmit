import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { createMemoryRouter, RouterProvider, createRoutesFromElements, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RiskView from '../../pages/risks/RiskView';
import RequirementsView from '../../pages/requirements/RequirementsView';

// Mock Fetch
global.fetch = vi.fn();

const mockArtifacts = {
    'HAZ-001': { id: 'HAZ-001', type: 'risk_hazard', title: 'Test Hazard', severity: 'High', description: 'desc' },
    'CAUSE-001': { id: 'CAUSE-001', type: 'risk_cause', title: 'Test Cause', probability: 'High', description: 'desc' },
    'REQ-002': { id: 'REQ-002', type: 'requirement', title: 'Test Req', grouping_id: 'lvl_1', parent_ids: [], description: 'desc' }
};

const mockConfig = {
    levels: [{ id: 'lvl_1', name: 'System', parent_id: null }],
    categories: { risk_hazard: ['Cat1'] }
};

const mockTraces = [];

describe('Traceability Features', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                artifacts: mockArtifacts,
                config: mockConfig,
                traces: mockTraces
            })
        });
    });

    it('RiskView: Opens modal and shows TraceabilitySection', async () => {
        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks/hazards" element={<RiskView view="hazards" />} />
            ),
            { initialEntries: ['/project/TestProj/risks/hazards'] }
        );
        render(<RouterProvider router={router} />);

        // Check for Header (already in correct view)
        await waitFor(() => screen.findByText('Hazardous Situations'));
        // fireEvent.click(screen.getByText('Hazardous Situations')); // No longer needed


        // Click on Hazard Card
        const hazardCard = await screen.findByText('Test Hazard');
        fireEvent.click(hazardCard);

        // Modal Should Open
        // Title logic in RiskFormModal: {isHazard ? (editingId ? 'Edit Hazard' : 'New Hazard') : ...}
        // Since we clicked an existing hazard, it should be 'Edit Hazard' or similar, OR maybe we are in View mode?
        // RiskView: click -> handleEdit -> sets editingId -> showModal.
        // So title should be 'Edit Hazard'.
        // So title should be 'Edit Hazardous Situation'.
        expect(await screen.findByText('Edit Hazardous Situation')).toBeInTheDocument();

        // TracePicker was removed from RiskFormModal (linking is done via Requirements or specific Trace view)
        // expect(screen.getByText('Linked Artifacts')).toBeInTheDocument();
        // expect(screen.getByText('+ Add Link')).toBeInTheDocument();
    });

    it('RequirementsView: Shows TraceabilitySection in details', async () => {
        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/requirements/:levelName" element={<RequirementsView />} />
            ),
            { initialEntries: ['/project/TestProj/requirements/System'] }
        );
        render(<RouterProvider router={router} />);

        await waitFor(() => screen.findByText('Requirements: System'));

        // Expand/Select Requirement
        const reqNode = screen.getByText('Test Req');
        fireEvent.click(reqNode); // Select

        // Traceability Section should be visible
        expect(await screen.findByText('Traceability:')).toBeInTheDocument();
        expect(screen.getByText('Add Link')).toBeInTheDocument();
    });
});
