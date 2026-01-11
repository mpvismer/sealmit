import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import GenericFormModal from '../../components/artifacts/GenericFormModal';
import { ProjectContext } from '../../contexts/ProjectContext';
// ... imports
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

// Mock Config & Props
const mockDefinition = {
    fields: {
        id: { type: 'unique', title: 'ID', prefix: 'TEST' },
        title: { type: 'text', title: 'Title' },
        description: { type: 'multiline_text', title: 'Description' },
        category: { type: 'select', title: 'Category', options: ['A', 'B'] }
    }
};

const mockArtifact = {
    id: 'TEST-001',
    title: 'Existing Item',
    description: 'Existing Description',
    attributes: {
        category: 'A'
    }
};

const mockProject = {
    config: {
        definitions: {},
        trace_types: {}
    },
    artifacts: {}
};

describe('GenericFormModal', () => {
    const renderWithContext = (ui) => {
        const router = createMemoryRouter([
            {
                path: '/',
                element: (
                    <ProjectContext.Provider value={{
                        config: mockProject.config,
                        artifacts: mockProject.artifacts,
                        project: mockProject
                    }}>
                        {ui}
                    </ProjectContext.Provider>
                )
            }
        ], {
            initialEntries: ['/'],
        });

        return render(
            <RouterProvider router={router} />
        );
    };

    it('renders correctly in Create mode', () => {
        renderWithContext(
            <GenericFormModal
                isOpen={true}
                onClose={() => { }}
                onSave={() => { }}
                type="test_type"
                definition={mockDefinition}
                initialData={null}
            />
        );

        expect(screen.getByText('Create Artifact')).toBeInTheDocument();
        expect(screen.getByLabelText('Title')).toHaveValue('');
        expect(screen.getByText('Create')).toBeInTheDocument(); // Button text
    });

    it('renders correctly in Edit mode', () => {
        renderWithContext(
            <GenericFormModal
                isOpen={true}
                onClose={() => { }}
                onSave={() => { }}
                type="test_type"
                definition={mockDefinition}
                initialData={mockArtifact}
            />
        );

        expect(screen.getByText('Edit Artifact')).toBeInTheDocument();
        expect(screen.getByLabelText('Title')).toHaveValue('Existing Item');
        expect(screen.getByLabelText('Description')).toHaveValue('Existing Description');
        expect(screen.getByLabelText('Category')).toHaveValue('A');
        expect(screen.getByText('Save')).toBeInTheDocument(); // Button text
    });

    it('calls onSave with correct data structure on submit', async () => {
        const handleSave = vi.fn();
        renderWithContext(
            <GenericFormModal
                isOpen={true}
                onClose={() => { }}
                onSave={handleSave}
                type="test_type"
                definition={mockDefinition}
                initialData={null}
            />
        );

        fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New Item' } });
        fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'New Desc' } });
        fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'B' } });

        fireEvent.click(screen.getByText('Create'));

        await waitFor(() => {
            expect(handleSave).toHaveBeenCalledWith({
                // ID is not expected if not typed
                title: 'New Item',
                description: 'New Desc',
                attributes: {
                    category: 'B'
                },
                type: 'test_type'
            });
        });
    });
});
