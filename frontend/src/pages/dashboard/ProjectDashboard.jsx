import React, { useState, useEffect } from 'react';
import { useParams, Routes, Route } from 'react-router-dom';
import './ProjectDashboard.css';

import { ProjectProvider } from '../../contexts/ProjectContext';
import Sidebar from '../../components/layout/Sidebar';
import GenericArtifactView from '../../components/artifacts/GenericArtifactView';
import ProjectSettings from '../settings/ProjectSettings';

function ProjectDashboard() {
    const { projectName } = useParams();
    const [projectData, setProjectData] = useState(null);

    const fetchProject = () => {
        fetch(`/api/projects/${projectName}`)
            .then(res => res.json())
            .then(data => setProjectData(data))
            .catch(err => console.error('Error fetching project:', err));
    };

    useEffect(() => {
        fetchProject();
    }, [projectName]);

    if (!projectData) return <div className="loading-state">Loading Project...</div>;

    return (
        <ProjectProvider project={projectData} refreshProject={fetchProject}>
            <div className="dashboard-container">
                <Sidebar />
                <main className="dashboard-content">
                    <Routes>
                        <Route index element={
                            <div className="overview-panel">
                                <h3>Project Overview</h3>
                                <p>Artifacts: {Object.keys(projectData.artifacts).length}</p>
                                <p>Traces: {projectData.traces.length}</p>
                            </div>
                        } />

                        {/* Dynamic Generic Route for all artifact views */}
                        <Route path="view/:viewId" element={<GenericArtifactView />} />

                        <Route path="settings" element={<ProjectSettings />} />
                    </Routes>
                </main>
            </div>
        </ProjectProvider>
    );
}

export default ProjectDashboard;
