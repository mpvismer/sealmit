import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import './ProjectSettings.css';

function ProjectSettings() {
    const { projectName } = useParams();
    const [settings, setSettings] = useState({
        enforce_single_parent: false,
        prevent_orphans_at_lower_levels: false
    });
    const [levels, setLevels] = useState([]);
    const [categories, setCategories] = useState({});
    const [hazardTypes, setHazardTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [activeTab, setActiveTab] = useState('general');

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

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

            // Handle legacy groupings/levels and new levels structure
            let rawLevels = projectData.config.levels || projectData.config.groupings || [];

            // Normalize
            const normalized = rawLevels.map((l, idx) => {
                if (typeof l === 'string') {
                    // Legacy string format
                    return {
                        id: `lvl_${Date.now()}_${idx}`,
                        name: l,
                        description: '',
                        parent_id: idx > 0 && typeof rawLevels[idx - 1] === 'string' ? rawLevels[idx - 1] : null // Best guess conversion
                    };
                }
                return {
                    ...l,
                    // ensure parent_id exists if missing
                    parent_id: l.parent_id !== undefined ? l.parent_id : null
                };
            });

            setLevels(normalized);
            setCategories(projectData.config.categories || {});
            setHazardTypes(projectData.config.hazard_types || []);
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

    const handleLevelChange = (id, field, value) => {
        setLevels(prev => prev.map(l =>
            l.id === id ? { ...l, [field]: value } : l
        ));
    };

    const addLevel = () => {
        const newId = `lvl_${Date.now()}`;
        // Default parent to null (top level)
        setLevels([...levels, { id: newId, name: 'New Level', description: '', parent_id: null }]);
    };

    const removeLevel = (id) => {
        const levelToRemove = levels.find(l => l.id === id);
        // Reset children's parent_id to null if their parent is removed
        setLevels(prev => prev
            .filter(l => l.id !== id)
            .map(l => l.parent_id === id ? { ...l, parent_id: null } : l)
        );
    };

    const handleDragEnd = (event) => {
        const { active, over } = event;

        if (active.id !== over.id) {
            setLevels((items) => {
                const oldIndex = items.findIndex(i => i.id === active.id);
                const newIndex = items.findIndex(i => i.id === over.id);
                return arrayMove(items, oldIndex, newIndex);
            });
        }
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

    const handleHazardTypeAdd = (value) => {
        if (!value.trim()) return;
        if (hazardTypes.includes(value.trim())) return;
        setHazardTypes([...hazardTypes, value.trim()]);
    };

    const handleHazardTypeRemove = (index) => {
        setHazardTypes(hazardTypes.filter((_, i) => i !== index));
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

            if (!levelsRes.ok) {
                const errorData = await levelsRes.json();
                throw new Error(errorData.detail || 'Failed to save levels');
            }

            // Save categories
            const catsRes = await fetch(`/api/projects/${projectName}/categories`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(categories)
            });

            if (!catsRes.ok) throw new Error('Failed to save categories');

            // Save hazard types
            const hzRes = await fetch(`/api/projects/${projectName}/hazard-types`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(hazardTypes)
            });

            if (!hzRes.ok) throw new Error('Failed to save hazard types');

            setMessage({ type: 'success', text: 'Settings saved successfully' });
            fetchData(); // Refresh to clean state
        } catch (err) {
            console.error('Error saving settings:', err);
            setMessage({ type: 'error', text: err.message });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="loading">Loading settings...</div>;

    return (
        <div className="settings-container">
            <div className="settings-header">
                <h2>Project Settings</h2>
                <div className="settings-actions">
                    <button
                        className="save-button"
                        onClick={saveSettings}
                        disabled={saving}
                    >
                        {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                    {message && (
                        <div className={`message-inline ${message.type}`}>
                            {message.text}
                        </div>
                    )}
                </div>
            </div>

            <div className="settings-tabs">
                <button
                    className={`tab-btn ${activeTab === 'general' ? 'active' : ''}`}
                    onClick={() => setActiveTab('general')}
                >
                    General
                </button>
                <button
                    className={`tab-btn ${activeTab === 'levels' ? 'active' : ''}`}
                    onClick={() => setActiveTab('levels')}
                >
                    Requirement Levels
                </button>
                <button
                    className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
                    onClick={() => setActiveTab('categories')}
                >
                    Categories
                </button>
                <button
                    className={`tab-btn ${activeTab === 'risk' ? 'active' : ''}`}
                    onClick={() => setActiveTab('risk')}
                >
                    Risk Management
                </button>
            </div>

            <div className="settings-body">
                {activeTab === 'general' && (
                    <div className="settings-section">
                        <h3>Traceability Rules</h3>
                        <div className="setting-card">
                            <div className="setting-info">
                                <h4>Single Parent Requirement</h4>
                                <p>When enabled, each requirement can only trace to one parent requirement.</p>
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
                                <p>When enabled, all requirements below the top level must have at least one parent requirement.</p>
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
                )}

                {activeTab === 'levels' && (
                    <div className="settings-section">
                        <h3>Requirement Levels</h3>
                        <p className="section-desc">Define the requirement levels and their hierarchy. Drag to reorder. Set 'Parent Level' to define structure.</p>

                        <div className="levels-list">
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={levels}
                                    strategy={verticalListSortingStrategy}
                                >
                                    {levels.map((level) => (
                                        <SortableLevelItem
                                            key={level.id}
                                            id={level.id}
                                            level={level}
                                            allLevels={levels}
                                            onChange={handleLevelChange}
                                            onRemove={removeLevel}
                                        />
                                    ))}
                                </SortableContext>
                            </DndContext>
                        </div>

                        <button className="add-level-btn" onClick={addLevel}>
                            + Add Requirement Level
                        </button>
                    </div>
                )}

                {activeTab === 'categories' && (
                    <div className="settings-section">
                        <h3>Artifact Categories</h3>
                        <p className="section-desc">Define valid categories for each artifact type to organize your data.</p>

                        <div className="categories-grid">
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
                )}

                {activeTab === 'risk' && (
                    <div className="settings-section">
                        <h3>Risk Management</h3>
                        <p className="section-desc">Configure risk settings.</p>

                        <SimpleListManager
                            title="Hazard Types"
                            items={hazardTypes}
                            onAdd={handleHazardTypeAdd}
                            onRemove={handleHazardTypeRemove}
                            placeholder="New Hazard Type..."
                        />
                    </div>
                )}
            </div>
        </div>
    );
}

function SortableLevelItem({ id, level, allLevels, onChange, onRemove }) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
    } = useSortable({ id: id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    // Filter potential parents: cannot be itself, and to avoid immediate cycles (simple UI check)
    // Backend does full cycle check.
    const potentialParents = allLevels.filter(l => l.id !== level.id);

    return (
        <div ref={setNodeRef} style={style} className="level-item">
            <div className="level-header">
                <div className="drag-handle" {...attributes} {...listeners}>
                    ☰
                </div>
                <button
                    className="remove-level-btn"
                    onClick={() => onRemove(level.id)}
                    title="Remove Level"
                >
                    ×
                </button>
            </div>
            <div className="requirement-level-fields">
                <div className="form-group">
                    <label>Name</label>
                    <input
                        type="text"
                        value={level.name}
                        onChange={(e) => onChange(level.id, 'name', e.target.value)}
                        placeholder="e.g. User, System"
                    />
                </div>
                <div className="form-group">
                    <label>Parent Level</label>
                    <select
                        value={level.parent_id || ''}
                        onChange={(e) => onChange(level.id, 'parent_id', e.target.value || null)}
                    >
                        <option value="">(None - Top Level)</option>
                        {potentialParents.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                </div>
                <div className="form-group">
                    <label>Description</label>
                    <input
                        type="text"
                        value={level.description}
                        onChange={(e) => onChange(level.id, 'description', e.target.value)}
                        placeholder="Purpose of this level..."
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

function SimpleListManager({ title, items, onAdd, onRemove, placeholder }) {
    const [newValue, setNewValue] = useState('');

    const handleAdd = () => {
        if (newValue.trim()) {
            onAdd(newValue);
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
                    placeholder={placeholder || "New Item..."}
                    onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <button onClick={handleAdd} className="add-cat-btn">+</button>
            </div>
            <div className="tags-list">
                {items.map((item, i) => (
                    <span key={i} className="cat-tag">
                        {item}
                        <button onClick={() => onRemove(i)}>×</button>
                    </span>
                ))}
                {items.length === 0 && <span className="no-cats">No items defined</span>}
            </div>
        </div>
    );
}

export default ProjectSettings;
