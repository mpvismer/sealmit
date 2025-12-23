import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RequirementsView from '../../pages/requirements/RequirementsView';

// Mock Fetch
global.fetch = vi.fn();

const mockArtifacts = {
    'REQ-101': { id: 'REQ-101', type: 'requirement', title: 'System Req 1', grouping_id: 'lvl_1', parent_ids: [], description: 'desc' },
    'REQ-102': { id: 'REQ-102', type: 'requirement', title: 'System Req 2', grouping_id: 'lvl_1', parent_ids: [], description: 'desc' },
    'HAZ-001': { id: 'HAZ-001', type: 'risk_hazard', title: 'Hazard 1', severity: 'High', description: 'desc' }
};

const mockConfig = {
    levels: [{ id: 'lvl_1', name: 'System', parent_id: null }],
    categories: {}
};

describe('Requirement Linking Logic', () => {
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

    it('Adds a trace from Requirement to Hazard (Mitigates)', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProj/requirements/System']}>
                <Routes>
                    <Route path="/project/:projectName/requirements/:levelName" element={<RequirementsView />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => screen.findByText('Requirements: System'));

        // Select Requirement REQ-101
        const reqNode = screen.getByText('System Req 1');
        fireEvent.click(reqNode);

        // Wait for Traceability Section
        await waitFor(() => screen.findByText('Traceability:'));

        // Select Target REQ-102
        // Finding the specific select for the traceability section inside the details might be tricky if there are multiple selects 
        // (though RequirementsView usually only has one in the details pane if not in edit mode).
        // Let's assume it's the combobox available in that section.

        // Use getAllByRole because there might be other selects on the page (e.g. filters?)
        // The TraceabilitySection has "Select Target..." option.
        const selects = screen.getAllByRole('combobox');
        const targetSelect = selects.find(s => s.innerHTML.includes('Select Target'));

        if (!targetSelect) throw new Error("Target select not found");

        fireEvent.change(targetSelect, { target: { value: 'HAZ-001' } });

        // Select Type: Mitigates
        // The TraceabilitySection defaults to mitigates if linkTypes includes it.
        // Let's verify passed values or just use defaults.

        // Mock POST response
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ source_id: 'REQ-101', target_id: 'HAZ-001', type: 'mitigates' })
        });

        // Mock Reload response
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                artifacts: mockArtifacts,
                config: mockConfig,
                traces: [{ source_id: 'REQ-101', target_id: 'HAZ-001', type: 'mitigates' }]
            })
        });

        // Click Add Link
        const addBtn = screen.getByText('Add Link');
        fireEvent.click(addBtn);

        // Verify POST
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/traces'),
            expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('"source_id":"REQ-101"')
            })
        ));
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/traces'),
            expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('"target_id":"HAZ-001"')
            })
        ));
    });
});
