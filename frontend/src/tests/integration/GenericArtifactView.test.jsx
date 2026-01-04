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
        'req_user': { type: 'requirement_user', title: 'User Requirements' }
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

const renderWithContext = (ui) => {
    return render(
        <ProjectContext.Provider value={{
            project: { config: mockConfig, artifacts: mockArtifacts },
            config: mockConfig,
            artifacts: mockArtifacts,
            refreshProject: vi.fn()
        }}>
            <MemoryRouter initialEntries={['/project/test/req_user']}>
                <Routes>
                    <Route path="/project/:projectName/:viewId" element={ui} />
                </Routes>
            </MemoryRouter>
        </ProjectContext.Provider>
    );
};

describe('GenericArtifactView', () => {
    it('renders artifact list correctly', async () => {
        renderWithContext(<GenericArtifactView />);

        await waitFor(() => {
            expect(screen.getByText('User Requirements')).toBeInTheDocument();
        });

        // Check columns
        expect(screen.getByText('ID')).toBeInTheDocument();
        expect(screen.getByText('Title')).toBeInTheDocument();

        // Check content
        expect(screen.getByText('REQ-001')).toBeInTheDocument();
        expect(screen.getByText('Login')).toBeInTheDocument();
    });

    it('renders trace column with resolved title', async () => {
        renderWithContext(<GenericArtifactView />);

        await waitFor(() => {
            // Should show "SYS-001: Auth System"
            expect(screen.getByText('SYS-001: Auth System')).toBeInTheDocument();
        });
    });
});
