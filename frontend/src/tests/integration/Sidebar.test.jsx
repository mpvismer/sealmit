import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Sidebar from '../../components/layout/Sidebar';
import { ProjectProvider } from '../../contexts/ProjectContext';

// Mock project config data
const mockProjectData = {
    name: 'Test Project',
    config: {
        name: 'Test Project',
        project_navigation: {
            requirements: { title: 'Requirements', type: 'requirement' },
            risks: { title: 'Risks', type: 'risk' }
        }
    },
    artifacts: {},
    traces: []
};

// Helper to render Sidebar with required providers
const renderSidebar = (projectName = 'test-project') => {
    return render(
        <MemoryRouter initialEntries={[`/project/${projectName}`]}>
            <Routes>
                <Route path="/project/:projectName" element={
                    <ProjectProvider project={mockProjectData} refreshProject={() => { }}>
                        <Sidebar />
                    </ProjectProvider>
                } />
                <Route path="/" element={<div data-testid="project-list">Project List</div>} />
            </Routes>
        </MemoryRouter>
    );
};

describe('Sidebar - User Profile Section', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders user profile toggle button at sidebar bottom', () => {
        renderSidebar();

        // Check for user profile button
        const profileButton = screen.getByTitle('User Menu');
        expect(profileButton).toBeInTheDocument();

        // Check for user name display
        expect(screen.getByText('Demo User')).toBeInTheDocument();
    });

    it('shows dropdown menu when profile toggle is clicked', () => {
        renderSidebar();

        // Initially dropdown should not be visible
        expect(screen.queryByText('🔄 Change Project')).not.toBeInTheDocument();

        // Click profile toggle
        const profileButton = screen.getByTitle('User Menu');
        fireEvent.click(profileButton);

        // Dropdown should now be visible
        expect(screen.getByText('🔄 Change Project')).toBeInTheDocument();
    });

    it('hides dropdown menu when clicking toggle again', () => {
        renderSidebar();

        const profileButton = screen.getByTitle('User Menu');

        // Open dropdown
        fireEvent.click(profileButton);
        expect(screen.getByText('🔄 Change Project')).toBeInTheDocument();

        // Close dropdown
        fireEvent.click(profileButton);
        expect(screen.queryByText('🔄 Change Project')).not.toBeInTheDocument();
    });

    it('"Change Project" link points to root path', () => {
        renderSidebar();

        // Open dropdown
        fireEvent.click(screen.getByTitle('User Menu'));

        // Check the link
        const changeProjectLink = screen.getByText('🔄 Change Project');
        expect(changeProjectLink).toBeInTheDocument();
        expect(changeProjectLink.closest('a')).toHaveAttribute('href', '/');
    });

    it('closes dropdown when "Change Project" is clicked', () => {
        renderSidebar();

        // Open dropdown
        fireEvent.click(screen.getByTitle('User Menu'));

        // Click Change Project
        const changeProjectLink = screen.getByText('🔄 Change Project');
        fireEvent.click(changeProjectLink);

        // Dropdown should be closed (link onClick closes it)
        expect(screen.queryByText('🔄 Change Project')).not.toBeInTheDocument();
    });
});

describe('Sidebar - Navigation', () => {
    it('renders project title from config', () => {
        renderSidebar();

        expect(screen.getByText('Test Project')).toBeInTheDocument();
    });

    it('renders Overview link', () => {
        renderSidebar();

        expect(screen.getByText('Overview')).toBeInTheDocument();
    });

    it('renders Settings link', () => {
        renderSidebar();

        expect(screen.getByText('Settings')).toBeInTheDocument();
    });

    it('renders dynamic navigation items from config', () => {
        renderSidebar();

        expect(screen.getByText('Requirements')).toBeInTheDocument();
        expect(screen.getByText('Risks')).toBeInTheDocument();
    });
});
