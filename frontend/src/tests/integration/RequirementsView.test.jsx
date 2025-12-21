import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi } from 'vitest';
import RequirementsView from '../../pages/RequirementsView';

// Mock fetch
global.fetch = vi.fn();

// Mock useParams
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useParams: () => ({ projectName: 'TestProj', levelName: 'User' }),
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
                    json: () => Promise.resolve({ enforce_single_parent: false, prevent_orphans_at_lower_levels: false }),
                });
            }
            if (url.includes('/api/projects/TestProj')) {
                return Promise.resolve({
                    ok: true,
                    json: () => Promise.resolve({
                        config: {
                            groupings: [
                                { id: 'l1', name: 'User', level: 1 },
                                { id: 'l2', name: 'System', level: 2 }
                            ]
                        },
                        artifacts: {
                            'req1': {
                                id: 'req1',
                                type: 'requirement',
                                title: 'Existing Req',
                                grouping_id: 'l1',
                                level: 'User', // Legacy
                                description: 'Desc'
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
            expect(screen.getByText('Requirements: User')).toBeInTheDocument();
        });

        expect(screen.getByText('Existing Req')).toBeInTheDocument();
    });

    it('opens add form and submits new requirement with grouping_id', async () => {
        render(
            <BrowserRouter>
                <RequirementsView />
            </BrowserRouter>
        );

        await waitFor(() => screen.getByText('Requirements: User'));

        fireEvent.click(screen.getByText('+ Add Requirement'));

        expect(screen.getByText('New Requirement')).toBeInTheDocument();

        // Fill form - use index-based queries since labels don't have htmlFor
        const textboxes = screen.getAllByRole('textbox');
        const titleInput = textboxes[0]; // First textbox is Title
        const descriptionTextarea = textboxes[1]; // Second is Description
        const justificationTextarea = textboxes[2]; // Third is Justification

        fireEvent.change(titleInput, { target: { value: 'New Req' } });
        fireEvent.change(descriptionTextarea, { target: { value: 'New Desc' } });

        // Check if level select uses IDs
        const levelSelect = screen.getAllByRole('combobox')[0]; // First select is Level

        expect(levelSelect.value).toBe('l1'); // Default should be first level ID

        // Mock save response
        fetch.mockImplementationOnce((url, options) => {
            if (url.endsWith('/artifacts') && options.method === 'POST') {
                const body = JSON.parse(options.body);
                expect(body.grouping_id).toBe('l1');
                return Promise.resolve({ ok: true });
            }
            return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        });

        fireEvent.click(screen.getByText('Save Requirement'));

        await waitFor(() => {
            expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/artifacts'), expect.objectContaining({
                method: 'POST'
            }));
        });
    });
});
