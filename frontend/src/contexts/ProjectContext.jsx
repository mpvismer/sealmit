import React, { createContext, useContext } from 'react';

export const ProjectContext = createContext(null);

export function ProjectProvider({ project, refreshProject, children }) {
    if (!project) return null;

    const value = {
        project,
        config: project.config,
        artifacts: project.artifacts,
        traces: project.traces,
        refreshProject
    };

    return (
        <ProjectContext.Provider value={value}>
            {children}
        </ProjectContext.Provider>
    );
}

export function useProject() {
    const context = useContext(ProjectContext);
    if (!context) {
        throw new Error('useProject must be used within a ProjectProvider');
    }
    return context;
}

// Alias for partial refactors if needed
export function useConfig() {
    const { config } = useProject();
    return config;
}
