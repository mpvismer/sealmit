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
                id: { unique: true, title: 'ID', prefix: 'REQ' },
                title: { type: 'text', title: 'Title' },
                source: { type: 'trace_outgoing', title: 'Source', target: 'system_requirement', edge_type: 'satisfies' }
            }
        },
        'system_requirement': {
            type: 'type_definition',
            title: 'System Requirement',
            fields: {
                id: { unique: true, title: 'ID', prefix: 'SYS' },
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

// Artifacts organized by nav item key (viewId) -> pk -> artifact
const mockArtifacts = {
    'req_user': {
        'REQ-001': {
            type: 'req_user',
            fields: {
                id: 'REQ-001',
                title: 'Login',
                source: ['SYS-001']
            }
        }
    },
    'req_user_table': {
        'REQ-001': {
            type: 'req_user_table',
            fields: {
                id: 'REQ-001',
                title: 'Login',
                source: ['SYS-001']
            }
        }
    },
    'system_requirement': {
        'SYS-001': {
            type: 'system_requirement',
            fields: {
                id: 'SYS-001',
                title: 'Auth System'
            }
        }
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

    it('renders trace field with linked count in List View', async () => {
        renderWithContext(<GenericArtifactView />);

        await waitFor(() => {
            // Should show "1 linked" for trace fields
            expect(screen.getByText('1 linked')).toBeInTheDocument();
        });
    });
});
