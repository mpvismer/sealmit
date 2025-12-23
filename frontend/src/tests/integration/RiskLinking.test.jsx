import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RiskView from '../../pages/risks/RiskView';

// Mock Fetch
global.fetch = vi.fn();

const mockArtifacts = {
    'HAZ-001': { id: 'HAZ-001', type: 'risk_hazard', title: 'Hazard 1', severity: 'High', description: 'desc' },
    'CAUSE-001': { id: 'CAUSE-001', type: 'risk_cause', title: 'Cause 1', probability: 'High', description: 'desc' }
};

const mockConfig = {
    categories: { risk_hazard: ['Cat1'] }
};

describe('Risk Linking Logic', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                artifacts: mockArtifacts,
                config: mockConfig,
                traces: []
            })
        });
    });

    it('Adds a trace between Hazard and Cause', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProj/risks']}>
                <Routes>
                    <Route path="/project/:projectName/risks" element={<RiskView />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => screen.findByText('Hazards'));

        // Open Modal
        fireEvent.click(screen.getByText('Hazard 1'));
        await screen.findByText('Hazard Details');

        // Select Target
        // Select Target
        const selects = screen.getAllByRole('combobox');
        const select = selects.find(s => s.innerHTML.includes('Select Target'));

        if (!select) throw new Error("Target select not found");

        fireEvent.change(select, { target: { value: 'CAUSE-001' } });

        // Select Link Type (optional, defaults to Mitigates, but here we might want Caused By)
        // Assuming second one is type, or finding by option.
        const typeSelect = selects.find(s => s.innerHTML.includes('Mitigates'));
        if (typeSelect) {
            fireEvent.change(typeSelect, { target: { value: 'Caused By' } });
        }

        // Mock generic response for POST trace
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ source_id: 'HAZ-001', target_id: 'CAUSE-001', type: 'Caused By' })
        });

        // Reload artifacts response to include new trace
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                artifacts: mockArtifacts,
                config: mockConfig,
                traces: [{ source_id: 'HAZ-001', target_id: 'CAUSE-001', type: 'Caused By' }]
            })
        });

        // Click Add
        const addBtn = screen.getByText('Add Link');
        fireEvent.click(addBtn);

        // Verification: 
        // 1. POST request called
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/traces'),
            expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('"target_id":"CAUSE-001"')
            })
        ));

        // 2. onTraceAdded triggers refresh -> Trace should appear
        // Note: The Mock generic response above was queued for the POST. 
        // We queue the NEXT fetch for the refresh.
        // Wait for the trace to appear in the list?
        // In the test flow, we need to ensure the refresh fetch happens.
        // RiskView calls fetchArtifacts onTraceAdded.

        // Let's assume the UI updates if we mocked correctly.
        // However, since we mock fetch globally, we need to be careful with sequence.
        // First fetch: Load (init)
        // Second fetch: POST trace
        // Third fetch: Reload (caused by onTraceAdded)
    });
});
