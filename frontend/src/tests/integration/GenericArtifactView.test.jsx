import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import GenericArtifactView from '../../components/artifacts/GenericArtifactView';
import { ProjectContext } from '../../contexts/ProjectContext';

// Mock Config
const mockConfig = {
    definitions: {
        'requirement_user': {
            type: 'type_definition',
            title: 'User Requirement',
            fields: {
                id: { type: 'unique', title: 'ID', prefix: 'REQ' },
                title: { type: 'text', title: 'Title' },
                source: { type: 'trace', title: 'Source', link_type: 'satisfies', direction: 'outgoing' }
            }
        },
        'system_requirement': {
            type: 'type_definition',
            title: 'System Requirement',
            fields: {
                id: { type: 'unique', title: 'ID', prefix: 'SYS' },
                title: { type: 'text', title: 'Title' }
            }
        }
    },
    trace_types: {
        'satisfies': { source: 'requirement_user', target: 'system_requirement' }
    },
    project_navigation: {
        'req_user': { type: 'requirement_user', title: 'User Requirements' },
        'req_user_table': { type: 'requirement_user', title: 'User Requirements Table', view: 'table' }
    }
};

const mockArtifacts = {
    'REQ-001': {
        id: 'REQ-001',
        type: 'requirement_user',
        title: 'Login',
        source: 'SYS-001'
    },
    'SYS-001': {
        id: 'SYS-001',
        type: 'system_requirement',
        title: 'Auth System'
    }
};

const renderWithContext = (ui, route = '/project/test/req_user') => {
    return render(
        <ProjectContext.Provider value={{
            project: { config: mockConfig, artifacts: mockArtifacts },
            config: mockConfig,
            artifacts: mockArtifacts,
            refreshProject: vi.fn()
        }}>
            <MemoryRouter initialEntries={[route]}>
                <Routes>
                    <Route path="/project/:projectName/:viewId" element={ui} />
                </Routes>
            </MemoryRouter>
        </ProjectContext.Provider>
    );
};

describe('GenericArtifactView', () => {
    it('renders artifact list (cards) correctly by default', async () => {
        renderWithContext(<GenericArtifactView />);

        await waitFor(() => {
            expect(screen.getByText('User Requirements')).toBeInTheDocument();
        });

        // Check for list view specific classes
        const listContainer = document.querySelector('.artifact-list');
        expect(listContainer).toBeInTheDocument();

        // Check content in cards - ID and Title are now separate elements
        expect(screen.getByText('REQ-001')).toBeInTheDocument();
        expect(screen.getByText('Login')).toBeInTheDocument();

        // Ensure table headers are NOT present
        expect(screen.queryByRole('columnheader', { name: 'ID' })).not.toBeInTheDocument();
    });

    it('renders artifact table when configured', async () => {
        // Render with route pointing to the table-configured view
        renderWithContext(<GenericArtifactView />, '/project/test/req_user_table');

        await waitFor(() => {
            expect(screen.getByText('User Requirements Table')).toBeInTheDocument();
        });

        // Check for table view specific classes
        const tableContainer = document.querySelector('.artifact-table');
        expect(tableContainer).toBeInTheDocument();

        // Check columns (Table Headers)
        expect(screen.getByText('ID')).toBeInTheDocument();
        expect(screen.getByText('Title')).toBeInTheDocument();

        // Check content
        expect(screen.getByText('REQ-001')).toBeInTheDocument();
        expect(screen.getByText('Login')).toBeInTheDocument();
    });

    it('renders trace field with resolved title in List View', async () => {
        renderWithContext(<GenericArtifactView />);

        await waitFor(() => {
            // Should show "SYS-001: Auth System"
            expect(screen.getByText('SYS-001: Auth System')).toBeInTheDocument();
        });
    });
});
