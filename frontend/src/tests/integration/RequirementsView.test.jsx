import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi } from 'vitest';
import React from 'react';
import RequirementsView from '../../pages/requirements/RequirementsView';

// Mock fetch
global.fetch = vi.fn();

// Mock useParams
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useParams: () => ({ projectName: 'TestProj', levelName: 'System' }), // Testing depth 2
    };
});

vi.mock('../../pages/requirements/RequirementFormModal', async () => {
    const React = await vi.importActual('react');
    const useState = React.useState || React.default.useState;

    return {
        default: ({ onSave, onCancel, editingReq, levels }) => {
            const [error, setError] = useState(null);
            return (
                <div data-testid="mock-modal">
                    <h2>Mock Modal</h2>
                    {error && <div data-testid="error-message">{error}</div>}
                    <button onClick={() => onCancel()}>Cancel</button>
                    <button onClick={async () => {
                        const res = await onSave({
                            title: 'Mock Req',
                            description: 'Mock Note',
                            grouping_id: editingReq ? editingReq.grouping_id : (levels[0]?.id || ''),
                            parent_ids: [],
                            category: ''
                        });
                        if (!res.success) setError(res.message);
                    }}>Save Invalid</button>
                    <button onClick={async () => {
                        const res = await onSave({
                            title: 'Mock Req',
                            description: 'Mock Note',
                            grouping_id: 'l2', // System
                            parent_ids: ['req1'], // Valid parent
                            category: ''
                        });
                        if (!res.success) setError(res.message);
                    }}>Save Valid</button>
                    <button onClick={async () => {
                        const res = await onSave({
                            title: 'Mock Req',
                            description: 'Mock Note',
                            grouping_id: 'l2', // System
                            parent_ids: [], // ORPHAN
                            category: ''
                        });
                        if (!res.success) setError(res.message);
                    }}>Save Orphan</button>
                </div>
            );
        }
    };
});

describe('RequirementsView', () => {
    beforeEach(() => {
        fetch.mockClear();
        // Mock default successful responses
        fetch.mockImplementation((url) => {
            if (url.includes('/settings')) {
                return Promise.resolve({
                    ok: true,
                    json: () => Promise.resolve({ enforce_single_parent: false, prevent_orphans_at_lower_levels: true }),
                });
            }
            if (url.includes('/api/projects/TestProj')) {
                return Promise.resolve({
                    ok: true,
                    json: () => Promise.resolve({
                        config: {
                            levels: [
                                { id: 'l1', name: 'User', parent_id: null },
                                { id: 'l2', name: 'System', parent_id: 'l1' }
                            ]
                        },
                        artifacts: {
                            'req1': {
                                id: 'req1',
                                type: 'requirement',
                                title: 'User Req 1',
                                grouping_id: 'l1',
                                description: 'User Desc'
                            },
                            'req2': {
                                id: 'req2',
                                type: 'requirement',
                                title: 'System Req 1',
                                grouping_id: 'l2',
                                parent_ids: ['req1'],
                                description: 'Sys Desc'
                            }
                        }
                    }),
                });
            }
            return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        });
    });

    it('renders and fetches data', async () => {
        render(
            <BrowserRouter>
                <RequirementsView />
            </BrowserRouter>
        );

        expect(screen.getByText('Loading requirements...')).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByText('Requirements: System')).toBeInTheDocument();
        });

        // "Description" (Sys Desc) should NOT be visible in the list anymore, 
        // but Title (System Req 1) should be.
        expect(screen.getByText('System Req 1')).toBeInTheDocument();
        expect(screen.queryByText('Sys Desc')).not.toBeInTheDocument();
    });

    it('requires parent when orphans disabled for lower levels', async () => {
        render(
            <BrowserRouter>
                <RequirementsView />
            </BrowserRouter>
        );

        await waitFor(() => screen.getByText('Requirements: System'));

        fireEvent.click(screen.getByText('+ Add Requirement'));

        // Interact with Mock Modal to trigger save of an orphan
        fireEvent.click(screen.getByText('Save Orphan'));

        // Should show validation error from RequirementsView
        await waitFor(() => {
            expect(screen.getByText('Orphan requirement (missing parent)')).toBeInTheDocument();
        });
    });

    it('allows saving when parent is selected', async () => {
        render(
            <BrowserRouter>
                <RequirementsView />
            </BrowserRouter>
        );

        await waitFor(() => screen.getByText('Requirements: System'));

        fireEvent.click(screen.getByText('+ Add Requirement'));

        // Mock save on backend
        fetch.mockImplementationOnce((url, options) => {
            if (url.endsWith('/artifacts') && options.method === 'POST') {
                return Promise.resolve({ ok: true });
            }
            return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        });

        // Interact with Mock Modal to trigger valid save
        fireEvent.click(screen.getByText('Save Valid'));

        await waitFor(() => {
            expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/artifacts'), expect.anything());
        });
    });

    it('opens editor on double click', async () => {
        render(
            <BrowserRouter>
                <RequirementsView />
            </BrowserRouter>
        );

        await waitFor(() => screen.getByText('Requirements: System'));

        // Find the requirement node (header or title)
        const reqTitle = screen.getByText('System Req 1');

        // Double click it
        fireEvent.doubleClick(reqTitle);

        // Expect the mock modal to appear (which means handleEdit was called)
        expect(screen.getByText('Mock Modal')).toBeInTheDocument();
    });

    it('toggles selection on single click', async () => {
        render(
            <BrowserRouter>
                <RequirementsView />
            </BrowserRouter>
        );

        await waitFor(() => screen.getByText('Requirements: System'));

        const reqTitle = screen.getByText('System Req 1');

        // Single click to select
        fireEvent.click(reqTitle);
        // We can't easily check internal state "selectedRequirement" without looking at side effects.
        // Side effect: The ".node-content" parent should have class "selected".
        // Or "node-details" becomes visible.

        // Let's verify "node-details" appearing (like Justification if present, or Parents). 
        // Our mock data has parent 'req1', so parents section should appear.
        expect(screen.getByText('Parents:')).toBeInTheDocument();

        // Click again to deselect
        fireEvent.click(reqTitle);

        // Parents section should disappear
        await waitFor(() => {
            expect(screen.queryByText('Parents:')).not.toBeInTheDocument();
        });
    });
});
