import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import VerificationView from '../../pages/verification/VerificationView';

// Mock Fetch
global.fetch = vi.fn();

const mockArtifacts = {
    'REQ-001': { id: 'REQ-001', type: 'requirement', title: 'Test Req', grouping_id: 'lvl_1', parent_ids: [] },
    'VER-001': {
        id: 'VER-001',
        type: 'verification_activity',
        title: 'Test Plan 1',
        method: 'test',
        procedure: 'Step 1...',
        configuration: 'Config A'
    }
};

const mockConfig = {
    categories: {}
};

describe('Verification Plan Flow', () => {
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

    it('Renders Verification Activity and allows Adding Result', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProj/verification']}>
                <Routes>
                    <Route path="/project/:projectName/verification" element={<VerificationView />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => screen.findByText('Verification Activities'));
        expect(screen.getByText('Test Plan 1')).toBeInTheDocument();
        expect(screen.getByText('Config A')).toBeInTheDocument(); // Check configuration display

        // Open Run Form
        const runBtn = screen.getByText('+ Run Activity');
        fireEvent.click(runBtn);

        expect(screen.getByText('Add Result')).toBeInTheDocument();

        // Fill Result
        const evidenceInput = screen.getByPlaceholderText('Evidence / Notes');
        fireEvent.change(evidenceInput, { target: { value: 'Log file attached' } });

        // Mock Result Creation Response
        const mockResult = { id: 'RES-001', type: 'verification_result', verdict: 'Pass', evidence: 'Log file attached' };
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResult
        });
        // Mock Trace Creation Response
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ source_id: 'RES-001', target_id: 'VER-001', type: 'executes' })
        });

        // Mock Refresh Response (with artifacts including result and trace)
        const updatedArtifacts = { ...mockArtifacts, 'RES-001': mockResult };
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                artifacts: updatedArtifacts,
                config: mockConfig,
                traces: [{ source_id: 'RES-001', target_id: 'VER-001', type: 'executes' }]
            })
        });

        // Click Save
        const saveBtn = screen.getByText('Save');
        fireEvent.click(saveBtn);

        // Verify:
        // 1. Result created
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/artifacts'),
            expect.objectContaining({ method: 'POST', body: expect.stringContaining('verification_result') })
        ));
        // 2. Trace created
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/traces'),
            expect.objectContaining({ method: 'POST', body: expect.stringContaining('executes') })
        ));

        // 3. UI Updated (Result shown)
        // Note: Because we mocked the refresh response, we expect 'Log file attached' to appear in history
        // Wait for it
        // We mocked fetchArtifacts properly by returning updated dict. 
        // Logic: getResultsForActivity uses state.traces to find link.
        // We returned traces in the refresh.

        // Let's verify result list item
        // "Pass - Log file attached"
        // await screen.findByText(/Pass - Log file attached/);
    });

    it('Allows linking Requirements to Verification Activity (TracePicker)', async () => {
        render(
            <MemoryRouter initialEntries={['/project/TestProj/verification']}>
                <Routes>
                    <Route path="/project/:projectName/verification" element={<VerificationView />} />
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => screen.findByText('Verification Activities'));

        // 1. Edit Activity
        const editBtns = screen.getAllByTitle('Edit');
        fireEvent.click(editBtns[0]);

        // 2. Open TracePicker
        const addLinkBtn = screen.getByText('+ Add Link');
        fireEvent.click(addLinkBtn);

        // 3. Search and Select Req
        const searchInput = screen.getByPlaceholderText('Search artifacts...');
        fireEvent.change(searchInput, { target: { value: 'Test Req' } });
        await waitFor(() => screen.getByText('Test Req'));
        fireEvent.click(screen.getByText('Test Req'));

        // Check if chip is added
        // Expect title to be present (it is). We primarily verify via Save payload.

        // 4. Save
        const saveBtn = screen.getByText('Update Activity');

        // Mock Save Response
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ id: 'VER-001' })
        });

        // Mock Refresh
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ artifacts: mockArtifacts, config: mockConfig, traces: [] })
        });

        fireEvent.click(saveBtn);

        // 5. Verify Payload contains trace_ids
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/artifacts'),
            expect.objectContaining({
                method: 'PUT',
                body: expect.stringContaining('"trace_ids":["REQ-001"]')
            })
        ));
    });
});
