import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './ProjectList.css';

function ProjectList() {
    const [projects, setProjects] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [newProjectName, setNewProjectName] = useState('');
    const [selectedTemplate, setSelectedTemplate] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        // Fetch Projects
        fetch('/api/projects/')
            .then(res => res.json())
            .then(data => setProjects(data))
            .catch(err => console.error('Error fetching projects:', err));

        // Fetch Templates
        fetch('/api/projects/templates')
            .then(res => res.json())
            .then(data => {
                setTemplates(data);
                if (data.length > 0) setSelectedTemplate(data[0]); // Default to first template
            })
            .catch(err => console.error('Error fetching templates:', err));
    }, []);

    const handleCreateProject = async (e) => {
        e.preventDefault();
        if (!newProjectName) return;

        try {
            const payload = {
                name: newProjectName,
                template: selectedTemplate || null
            };

            const res = await fetch('/api/projects/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                navigate(`/project/${newProjectName}`);
            } else {
                const err = await res.json();
                alert(`Failed to create project: ${err.detail || 'Unknown error'}`);
            }
        } catch (err) {
            console.error('Error creating project:', err);
            alert('Error creating project');
        }
    };

    return (
        <div className="project-list-container">
            <h1>Projects</h1>

            <div className="create-project-card">
                <h2>Start a New Project</h2>
                <form onSubmit={handleCreateProject} className="create-project-form">
                    <div className="form-group">
                        <label>Project Name</label>
                        <input
                            type="text"
                            value={newProjectName}
                            onChange={(e) => setNewProjectName(e.target.value)}
                            placeholder="My Critical System"
                            className="project-input"
                            required
                        />
                    </div>
                    
                    <div className="form-group">
                        <label>Template</label>
                        <select 
                            value={selectedTemplate} 
                            onChange={(e) => setSelectedTemplate(e.target.value)}
                            className="template-select"
                        >
                            <option value="">Empty (No Template)</option>
                            {templates.map(tpl => (
                                <option key={tpl} value={tpl}>{tpl.replace('.json', '')}</option>
                            ))}
                        </select>
                        <small className="template-hint">
                            {selectedTemplate ? `Initialize with ${selectedTemplate}` : 'Start with a completely empty project structure.'}
                        </small>
                    </div>

                    <button type="submit" className="create-btn">
                        Create Project
                    </button>
                </form>
            </div>

            <div className="projects-grid">
                {projects.map(project => (
                    <Link key={project} to={`/project/${project}`} className="project-card">
                        <h3>{project}</h3>
                    </Link>
                ))}
            </div>
        </div>
    );
}

export default ProjectList;
