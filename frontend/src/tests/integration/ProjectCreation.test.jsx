import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProjectList from '../../pages/dashboard/ProjectList';

// Mock navigation
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

describe('ProjectList - Creation with Templates', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        global.fetch = vi.fn();
        mockNavigate.mockClear();
    });

    it('fetches and lists templates on mount', async () => {
        // Mock responses
        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ['Project A'],
            }) // projects fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ['scada_template.json', 'med_device.json'],
            }); // templates fetch

        render(
            <BrowserRouter>
                <ProjectList />
            </BrowserRouter>
        );

        // Check if templates key are loaded into the select
        // We wait for the select to populate
        await waitFor(() => {
            const options = screen.getAllByRole('option');
            // 1 default (Empty) + 2 fetched = 3
            // Assuming "Empty" is always there
            const templateOptions = options.map(opt => opt.textContent);
            expect(templateOptions).toContain('scada_template');
            expect(templateOptions).toContain('med_device');
        });
    });

    it('selects a template and sends correct payload on create', async () => {
        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => [],
            }) // projects fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ['sample_sealm.json'],
            }) // templates fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ name: 'NewProj', template: 'sample_sealm.json' }),
            }); // create submit response

        render(
            <BrowserRouter>
                <ProjectList />
            </BrowserRouter>
        );

        // Wait for templates to load
        await waitFor(() => expect(screen.getByText('sample_sealm')).toBeInTheDocument());

        // Fill form
        const nameInput = screen.getByPlaceholderText(/My Critical System/i);
        fireEvent.change(nameInput, { target: { value: 'NewProj' } });

        // Select template (it might be selected by default if logic says so, but let's change it explicitly if needed or verify default)
        // logic says: if (data.length > 0) setSelectedTemplate(data[0]);
        // So 'sample_sealm.json' should be selected by default in this mock scenario
        const select = screen.getByRole('combobox');
        expect(select.value).toBe('sample_sealm.json');

        // Click create
        const createBtn = screen.getByText(/Create Project/i);
        fireEvent.click(createBtn);

        await waitFor(() => {
            // Check the POST call
            expect(global.fetch).toHaveBeenCalledTimes(3); // projects, templates, create
            const createCall = global.fetch.mock.calls[2];
            expect(createCall[0]).toBe('/api/projects/');
            expect(createCall[1].method).toBe('POST');

            const body = JSON.parse(createCall[1].body);
            expect(body.name).toBe('NewProj');
            expect(body.template).toBe('sample_sealm.json');
        });

        expect(mockNavigate).toHaveBeenCalledWith('/project/NewProj');
    });

    it('sends null template when Empty is selected', async () => {
        global.fetch
            .mockResolvedValueOnce({ ok: true, json: async () => [] })
            .mockResolvedValueOnce({ ok: true, json: async () => ['template1.json'] })
            .mockResolvedValueOnce({ ok: true, json: async () => ({}) });

        render(
            <BrowserRouter>
                <ProjectList />
            </BrowserRouter>
        );

        await waitFor(() => expect(screen.getByText('template1')).toBeInTheDocument());

        // Change to Empty
        const select = screen.getByRole('combobox');
        fireEvent.change(select, { target: { value: '' } });

        // Fill name
        const nameInput = screen.getByPlaceholderText(/My Critical System/i);
        fireEvent.change(nameInput, { target: { value: 'EmptyProj' } });

        // Submit
        fireEvent.click(screen.getByText(/Create Project/i));

        await waitFor(() => {
            const createCall = global.fetch.mock.calls[2];
            const body = JSON.parse(createCall[1].body);
            expect(body.name).toBe('EmptyProj');
            expect(body.template).toBeNull();
        });
    });
});
