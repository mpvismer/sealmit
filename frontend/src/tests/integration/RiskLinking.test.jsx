import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { createMemoryRouter, RouterProvider, createRoutesFromElements, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RiskView from '../../pages/risks/RiskView';

// Mock Fetch
global.fetch = vi.fn();

const mockArtifacts = {
    'REQ-001': { id: 'REQ-001', type: 'requirement', title: 'Safety Requirement 1', description: 'desc' },
    'CAUSE-001': { id: 'CAUSE-001', type: 'risk_cause', title: 'Cause 1', probability: 'High', description: 'desc' }
};

const mockConfig = {
    categories: { risk_hazard: ['Cat1'] },
    hazard_types: ['Biological', 'Electrical']
};

describe('Risk Management Integration', () => {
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

    it('Renders Hazardous Situations view and allows adding a Hazard with Links', async () => {
        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks/hazards" element={<RiskView view="hazards" />} />
            ),
            { initialEntries: ['/project/TestProj/risks/hazards'] }
        );
        render(<RouterProvider router={router} />);

        // 1. Check Header
        await waitFor(() => screen.findByRole('heading', { name: /Hazardous Situations/i }));

        // 2. Click Add Hazard
        fireEvent.click(screen.getByTitle('Add Hazardous Situation'));

        // 3. Fill Form
        const idInput = screen.getByPlaceholderText(/e.g. HAZ-001/i);
        fireEvent.change(idInput, { target: { value: 'HAZ-NEW' } });

        const titleInput = screen.getByPlaceholderText(/Enter Hazardous Situation Title/i);
        fireEvent.change(titleInput, { target: { value: 'New Hazard' } });

        // Toggle and Fill Notes (which maps to description)
        const notesBtn = screen.getByText('(+ Add Notes)');
        fireEvent.click(notesBtn);

        const notesInput = screen.getByPlaceholderText(/Internal notes/i);
        fireEvent.change(notesInput, { target: { value: 'Hazard Description' } });

        // 4. TracePicker Removed
        // (TracePicker logic removed as per requirements)

        // 5. Save
        const saveBtn = screen.getByText('Save');

        // Mock save response
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ id: 'HAZ-NEW', title: 'New Hazard' })
        });

        fireEvent.click(saveBtn);

        // 6. Verify Payload
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/artifacts'),
            expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('"title":"New Hazard"')
            })
        ));
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/artifacts'),
            expect.objectContaining({
                body: expect.stringContaining('"description":"Hazard Description"')
            })
        ));

        // Verify trace_ids in payload (Logic removed, just checking type)
        const callArgs = fetch.mock.calls.find(call => call[1]?.method === 'POST');
        if (!callArgs) {
            console.log('Fetch calls:', fetch.mock.calls);
            throw new Error('POST call not found');
        }
        const body = JSON.parse(callArgs[1].body);
        // expect(body.trace_ids).toContain('REQ-001'); // Trace logic removed
        expect(body.type).toBe('risk_hazard');
    });

    it('Closes modal on Esc key press', async () => {
        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks/hazards" element={<RiskView view="hazards" />} />
            ),
            { initialEntries: ['/project/TestProj/risks/hazards'] }
        );
        render(<RouterProvider router={router} />);

        // Open Modal
        await waitFor(() => screen.findByRole('heading', { name: /Hazardous Situations/i }));
        fireEvent.click(screen.getByTitle('Add Hazardous Situation'));
        await waitFor(() => screen.findByText('New Hazardous Situation'));

        // Press Esc
        fireEvent.keyDown(document, { key: 'Escape' });

        // Modal should be gone
        await waitFor(() => expect(screen.queryByText('New Hazardous Situation')).not.toBeInTheDocument());
    });

    it('Navigate directly to views and verify list rendering', async () => {
        // Setup artifacts with a Hazard
        const artifactsWithHazard = {
            ...mockArtifacts,
            'HAZ-001': { id: 'HAZ-001', type: 'risk_hazard', title: 'Existing Hazard', severity: 'High', hazard_type: 'Electrical' }
        };

        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                artifacts: artifactsWithHazard,
                config: mockConfig,
                traces: []
            })
        });

        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks/hazards" element={<RiskView view="hazards" />} />
            ),
            { initialEntries: ['/project/TestProj/risks/hazards'] }
        );
        render(<RouterProvider router={router} />);

        // Default tab is Hazards based on view prop
        await waitFor(() => screen.findByRole('heading', { name: 'Hazardous Situations' }));

        // Check for card
        await waitFor(() => screen.getByText('Existing Hazard'));
        expect(screen.getByText('Electrical')).toBeInTheDocument(); // Hazard Type Badge
    });

    it('Renders Harms view and allows adding a Harm with Custom ID', async () => {
        const router = createMemoryRouter(
            createRoutesFromElements(
                <Route path="/project/:projectName/risks/harms" element={<RiskView view="harms" />} />
            ),
            { initialEntries: ['/project/TestProj/risks/harms'] }
        );
        render(<RouterProvider router={router} />);

        // Header
        await waitFor(() => screen.findByRole('heading', { name: 'Harms' }));

        // Click Add Harm
        fireEvent.click(screen.getByTitle('Add Harm'));

        // Fill Form
        const idInput = screen.getByPlaceholderText(/e.g. HARM-001/i);
        fireEvent.change(idInput, { target: { value: 'HARM-CUSTOM-1' } });

        fireEvent.change(screen.getByPlaceholderText('Enter Harm Title...'), { target: { value: 'Infection' } });
        fireEvent.change(screen.getByPlaceholderText('Explain severity based on clinical data...'), { target: { value: 'High risk' } });

        // Save
        const saveBtn = screen.getByText('Save');
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ id: 'HARM-CUSTOM-1', title: 'Infection' })
        });
        fireEvent.click(saveBtn);

        // Verify Payload
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining('/artifacts'),
            expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('"id":"HARM-CUSTOM-1"')
            })
        ));
    });
});
