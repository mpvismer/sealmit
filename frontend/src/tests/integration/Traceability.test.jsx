import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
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
        render(
            <MemoryRouter initialEntries={['/project/TestProj/risks']}>
                <Routes>
                    <Route path="/project/:projectName/risks" element={<RiskView />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => screen.findByText('Hazards'));

        // Click on Hazard Card
        const hazardCard = screen.getByText('Test Hazard');
        fireEvent.click(hazardCard);

        // Modal Should Open
        expect(await screen.findByText('Hazard Details')).toBeInTheDocument();
        expect(screen.getByText('Traceability')).toBeInTheDocument();
        expect(screen.getByText('Add Link')).toBeInTheDocument();
    });

    it('RequirementsView: Shows TraceabilitySection in details', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProj/requirements/System']}>
                <Routes>
                    <Route path="/project/:projectName/requirements/:levelName" element={<RequirementsView />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => screen.findByText('Requirements: System'));

        // Expand/Select Requirement
        const reqNode = screen.getByText('Test Req');
        fireEvent.click(reqNode); // Select

        // Traceability Section should be visible
        expect(await screen.findByText('Traceability:')).toBeInTheDocument();
        expect(screen.getByText('Add Link')).toBeInTheDocument();
    });
});
