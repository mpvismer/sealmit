import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import RequirementFormModal from '../RequirementFormModal';

// Mock react-router-dom hooks
vi.mock('react-router-dom', () => ({
    useBlocker: vi.fn(() => ({ state: 'unblocked' })),
}));

describe('RequirementFormModal', () => {
    const mockLevels = [
        { id: 'lvl_1', name: 'Leve 1' },
        { id: 'lvl_2', name: 'Level 2', parent_id: 'lvl_1' }
    ];
    const mockArtifacts = {};
    const mockSettings = { enforce_single_parent: false };
    const mockConfig = { categories: {} };
    const mockRequirements = [
        { id: 'req_1', title: 'Parent Req 1', grouping_id: 'lvl_1' },
        { id: 'req_2', title: 'Parent Req 2', grouping_id: 'lvl_1' }
    ];
    const mockOnSave = vi.fn(() => Promise.resolve({ success: true }));
    const mockOnCancel = vi.fn();

    it('renders correctly for new requirement', () => {
        render(
            <RequirementFormModal
                editingReq={null}
                levels={mockLevels}
                artifacts={mockArtifacts}
                settings={mockSettings}
                levelName={null}
                config={mockConfig}
                requirements={mockRequirements}
                onSave={mockOnSave}
                onCancel={mockOnCancel}
            />
        );

        expect(screen.getByText('New Requirement')).toBeInTheDocument();
        expect(screen.getByLabelText(/Title/i)).toBeInTheDocument();
        expect(screen.getByText('(+ Add Notes)')).toBeInTheDocument();
        expect(screen.queryByLabelText('Notes')).not.toBeInTheDocument(); // Notes textarea hidden
    });

    it('toggles notes field', () => {
        render(
            <RequirementFormModal
                editingReq={null}
                levels={mockLevels}
                artifacts={mockArtifacts}
                settings={mockSettings}
                levelName={null}
                config={mockConfig}
                requirements={mockRequirements}
                onSave={mockOnSave}
                onCancel={mockOnCancel}
            />
        );

        const toggleBtn = screen.getByText('(+ Add Notes)');
        fireEvent.click(toggleBtn);

        expect(screen.getByPlaceholderText('Optional notes for this requirement...')).toBeInTheDocument();
        expect(screen.getByText('(- Hide)')).toBeInTheDocument();
    });

    it('submits form with correct data', async () => {
        render(
            <RequirementFormModal
                editingReq={null}
                levels={mockLevels}
                artifacts={mockArtifacts}
                settings={mockSettings}
                levelName={null}
                config={mockConfig}
                requirements={mockRequirements}
                onSave={mockOnSave}
                onCancel={mockOnCancel}
            />
        );

        fireEvent.change(screen.getByLabelText(/Title/i), { target: { value: 'Test Req' } });

        // Add note
        fireEvent.click(screen.getByText('(+ Add Notes)'));
        fireEvent.change(screen.getByPlaceholderText('Optional notes for this requirement...'), { target: { value: 'My Note' } });

        fireEvent.click(screen.getByText('Save Requirement'));

        await waitFor(() => {
            expect(mockOnSave).toHaveBeenCalledWith(expect.objectContaining({
                title: 'Test Req',
                description: 'My Note', // backend 'description' field maps to 'Notes' UI
                grouping_id: 'lvl_1' // default
            }));
        });
    });

    it('selects and removes parents', async () => {
        render(
            <RequirementFormModal
                editingReq={{
                    title: 'Child Req',
                    grouping_id: 'lvl_2', // Has parent lvl_1
                    parent_ids: [],
                    description: '',
                    justification: ''
                }}
                levels={mockLevels}
                artifacts={mockArtifacts}
                settings={mockSettings}
                levelName={null}
                config={mockConfig}
                requirements={mockRequirements}
                onSave={mockOnSave}
                onCancel={mockOnCancel}
            />
        );

        // Open popup
        fireEvent.click(screen.getByText('(+) Add'));

        // Search (optional, but good to test existence)
        const searchInput = screen.getByPlaceholderText('Search parents...');
        expect(searchInput).toBeInTheDocument();

        // Select option
        fireEvent.click(screen.getByText('Parent Req 1'));

        // Assert chip appears
        expect(screen.getByText('Parent Req 1')).toBeInTheDocument();

        // Remove parent
        const removeBtn = screen.getByTitle('Remove parent');
        fireEvent.click(removeBtn);

        expect(screen.queryByText('Parent Req 1')).not.toBeInTheDocument();
    });

    it('supports keyboard interactions in parent picker', async () => {
        render(
            <RequirementFormModal
                editingReq={{
                    title: 'Child Req',
                    grouping_id: 'lvl_2',
                    parent_ids: [],
                    description: '',
                    justification: ''
                }}
                levels={mockLevels}
                artifacts={mockArtifacts}
                settings={mockSettings}
                levelName={null}
                config={mockConfig}
                requirements={mockRequirements}
                onSave={mockOnSave}
                onCancel={mockOnCancel}
            />
        );

        // Open popup
        fireEvent.click(screen.getByText('(+) Add'));

        const searchInput = screen.getByPlaceholderText('Search parents...');

        // Search
        fireEvent.change(searchInput, { target: { value: 'Req 1' } });

        // Press Enter to select first result
        fireEvent.keyDown(searchInput, { key: 'Enter', code: 'Enter' });

        // Verify selection
        expect(screen.getByText('Parent Req 1')).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Search parents...')).not.toBeInTheDocument(); // Popup closed

        // Re-open and test Escape
        fireEvent.click(screen.getByText('(+) Add'));
        expect(screen.getByPlaceholderText('Search parents...')).toBeInTheDocument();

        fireEvent.keyDown(screen.getByPlaceholderText('Search parents...'), { key: 'Escape', code: 'Escape' });
        expect(screen.queryByPlaceholderText('Search parents...')).not.toBeInTheDocument(); // Popup closed
    });
});
