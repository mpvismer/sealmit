import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './ProjectSettings.css';

function ProjectSettings() {
    const { projectName } = useParams();
    const [settings, setSettings] = useState({
        enforce_single_parent: false,
        prevent_orphans_at_lower_levels: false
    });
    const [levels, setLevels] = useState([]);
    const [categories, setCategories] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        fetchData();
    }, [projectName]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [settingsRes, projectRes] = await Promise.all([
                fetch(`/api/projects/${projectName}/settings`),
                fetch(`/api/projects/${projectName}`)
            ]);

            if (!settingsRes.ok || !projectRes.ok) throw new Error('Failed to fetch data');

            const settingsData = await settingsRes.json();
            const projectData = await projectRes.json();

            setSettings(settingsData);

            const normalizedLevels = projectData.config.levels.map(level => {
                if (typeof level === 'string') {
                    return { name: level, description: '', id: level };
                }
                return level;
            });
            setLevels(normalizedLevels);
            setCategories(projectData.config.categories || {});
        } catch (err) {
            console.error('Error fetching settings:', err);
            setMessage({ type: 'error', text: 'Failed to load settings' });
        } finally {
            setLoading(false);
        }
    };

    const handleSettingChange = (key) => {
        setSettings(prev => ({
            ...prev,
            [key]: !prev[key]
        }));
    };

    const handleLevelChange = (index, field, value) => {
        const newLevels = [...levels];
        newLevels[index] = { ...newLevels[index], [field]: value };
        setLevels(newLevels);
    };

    const addLevel = () => {
        const newId = `lvl_${Date.now()}`;
        setLevels([...levels, { id: newId, name: 'New Level', description: '' }]);
    };

    const removeLevel = (index) => {
        const newLevels = levels.filter((_, i) => i !== index);
        setLevels(newLevels);
    };

    const handleCategoryAdd = (key, value) => {
        if (!value.trim()) return;
        const currentCats = categories[key] || [];
        if (currentCats.includes(value.trim())) return;

        setCategories({
            ...categories,
            [key]: [...currentCats, value.trim()]
        });
    };

    const handleCategoryRemove = (key, index) => {
        const currentCats = categories[key] || [];
        setCategories({
            ...categories,
            [key]: currentCats.filter((_, i) => i !== index)
        });
    };

    const saveSettings = async () => {
        try {
            setSaving(true);
            setMessage(null);

            // Save settings
            const settingsRes = await fetch(`/api/projects/${projectName}/settings`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings)
            });

            if (!settingsRes.ok) throw new Error('Failed to save settings');

            // Save levels
            const levelsRes = await fetch(`/api/projects/${projectName}/levels`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(levels)
            });

            if (!levelsRes.ok) throw new Error('Failed to save levels');

            // Save categories
            const catsRes = await fetch(`/api/projects/${projectName}/categories`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(categories)
            });

            if (!catsRes.ok) throw new Error('Failed to save categories');

            setMessage({ type: 'success', text: 'Settings saved successfully' });
        } catch (err) {
            console.error('Error saving settings:', err);
            setMessage({ type: 'error', text: 'Failed to save settings' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="loading">Loading settings...</div>;

    return (
        <div className="settings-container">
            <div className="settings-header">
                <h2>Project Settings</h2>
                <button
                    className="save-button"
                    onClick={saveSettings}
                    disabled={saving}
                >
                    {saving ? 'Saving...' : 'Save Changes'}
                </button>
            </div>

            {message && (
                <div className={`message ${message.type}`}>
                    {message.text}
                </div>
            )}

            <div className="settings-section">
                <h3>Traceability Rules</h3>
                <div className="setting-card">
                    <div className="setting-info">
                        <h4>Single Parent Requirement</h4>
                        <p>When enabled, each requirement can only trace to one parent requirement. This enforces clean hierarchical decomposition following systems engineering best practices. When disabled (default), requirements can trace to multiple parents for flexibility in complex projects.</p>
                    </div>
                    <div className="setting-control">
                        <label className="switch">
                            <input
                                type="checkbox"
                                checked={settings.enforce_single_parent}
                                onChange={() => handleSettingChange('enforce_single_parent')}
                            />
                            <span className="slider round"></span>
                        </label>
                    </div>
                </div>

                <div className="setting-card">
                    <div className="setting-info">
                        <h4>Prevent Orphan Requirements</h4>
                        <p>When enabled, all requirements below the top level must have at least one parent requirement. This ensures complete traceability throughout the requirement hierarchy. Top-level requirements are always allowed to have no parent. When disabled, orphan requirements are permitted at any level.</p>
                    </div>
                    <div className="setting-control">
                        <label className="switch">
                            <input
                                type="checkbox"
                                checked={settings.prevent_orphans_at_lower_levels}
                                onChange={() => handleSettingChange('prevent_orphans_at_lower_levels')}
                            />
                            <span className="slider round"></span>
                        </label>
                    </div>
                </div>
            </div>

            <div className="settings-section">
                <h3>Requirement Levels</h3>
                <p className="section-desc">Define the hierarchy levels for requirements in this project. Order matters - top to bottom corresponds to high-level to low-level.</p>

                <div className="levels-list">
                    {levels.map((level, index) => (
                        <div key={level.id || index} className="level-item">
                            <div className="level-header">
                                <span className="level-number">{index + 1}</span>
                                <button
                                    className="remove-level-btn"
                                    onClick={() => removeLevel(index)}
                                    title="Remove Level"
                                >
                                    ×
                                </button>
                            </div>
                            <div className="level-fields">
                                <div className="form-group">
                                    <label>Level Name</label>
                                    <input
                                        type="text"
                                        value={level.name}
                                        onChange={(e) => handleLevelChange(index, 'name', e.target.value)}
                                        placeholder="e.g. User, System"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Description</label>
                                    <input
                                        type="text"
                                        value={level.description}
                                        onChange={(e) => handleLevelChange(index, 'description', e.target.value)}
                                        placeholder="Purpose of this level..."
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <button className="add-level-btn" onClick={addLevel}>
                    + Add Requirement Level
                </button>
            </div>

            <div className="settings-section">
                <h3>Artifact Categories</h3>
                <p className="section-desc">Define valid categories for each artifact type to organize your data.</p>

                <div className="categories-grid">
                    {/* Requirement Levels */}
                    {levels.map((level, index) => (
                        <CategoryManager
                            key={`req-${level.id || index}`}
                            title={`Requirements: ${level.name}`}
                            catKey={`requirement_${level.id || index}`}
                            categories={categories[`requirement_${level.id || index}`] || []}
                            onAdd={handleCategoryAdd}
                            onRemove={handleCategoryRemove}
                        />
                    ))}

                    {/* Other Artifacts */}
                    <CategoryManager
                        title="Risk Hazards"
                        catKey="risk_hazard"
                        categories={categories['risk_hazard'] || []}
                        onAdd={handleCategoryAdd}
                        onRemove={handleCategoryRemove}
                    />
                    <CategoryManager
                        title="Risk Causes"
                        catKey="risk_cause"
                        categories={categories['risk_cause'] || []}
                        onAdd={handleCategoryAdd}
                        onRemove={handleCategoryRemove}
                    />
                    <CategoryManager
                        title="Verification Activities"
                        catKey="verification_activity"
                        categories={categories['verification_activity'] || []}
                        onAdd={handleCategoryAdd}
                        onRemove={handleCategoryRemove}
                    />
                </div>
            </div>
        </div>
    );
}

function CategoryManager({ title, catKey, categories, onAdd, onRemove }) {
    const [newValue, setNewValue] = useState('');

    const handleAdd = () => {
        if (newValue.trim()) {
            onAdd(catKey, newValue);
            setNewValue('');
        }
    };

    return (
        <div className="category-group">
            <h4>{title}</h4>
            <div className="category-input-group">
                <input
                    type="text"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    placeholder="New Category..."
                    onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <button onClick={handleAdd} className="add-cat-btn">+</button>
            </div>
            <div className="tags-list">
                {categories.map((cat, i) => (
                    <span key={i} className="cat-tag">
                        {cat}
                        <button onClick={() => onRemove(catKey, i)}>×</button>
                    </span>
                ))}
                {categories.length === 0 && <span className="no-cats">No categories defined</span>}
            </div>
        </div>
    );
}

export default ProjectSettings;
