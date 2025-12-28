import React, { useState, useEffect } from 'react';
import FormModal from '../../components/common/FormModal';

function RiskEntryModal({
    artifacts,
    config,
    onSave, // (entryData) => void
    onCancel
}) {
    // We need to capture 3 artifacts: Cause (optional existing), Hazard (optional existing), Harm (optional existing)
    // For now, to keep it simple as per request "allow user to specifically add row entries", we will assume mostly new or selecting from list.

    // Structure of entryData:
    // {
    //    cause: { id, title, probability (P1) } | newCauseData,
    //    hazard: { id, title, severity, p2, hazard_type } | newHazardData,
    //    harm: { id, title, severity } | newHarmData
    // }

    const [step, setStep] = useState(1); // 1: Cause, 2: Hazard, 3: Harm

    const generateId = (prefix) => `${prefix}-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;

    const [causeData, setCauseData] = useState({ mode: 'new', id: '', title: '', probability: 'Medium' });
    const [hazardData, setHazardData] = useState({ mode: 'new', id: '', title: '', severity: 'Medium', p2: 'Medium', hazard_type: '' });
    const [harmData, setHarmData] = useState({ mode: 'new', id: '', title: '', severity: 'Medium' });

    // Filter lists
    const causes = Object.values(artifacts).filter(a => a.type === 'risk_cause');
    const hazards = Object.values(artifacts).filter(a => a.type === 'risk_hazard');
    const harms = Object.values(artifacts).filter(a => a.type === 'risk_harm');

    const handleSave = () => {
        onSave({
            cause: causeData,
            hazard: hazardData,
            harm: harmData
        });
    };

    // Initialize IDs for new items
    useEffect(() => {
        // Only if ID is empty, meaning we haven't initialized or user cleared it (though they can't clear ID easily in this UI)
        if (causeData.mode === 'new' && !causeData.id) setCauseData(prev => ({ ...prev, id: generateId('CAUSE') }));
        if (hazardData.mode === 'new' && !hazardData.id) setHazardData(prev => ({ ...prev, id: generateId('HAZ') }));
        if (harmData.mode === 'new' && !harmData.id) setHarmData(prev => ({ ...prev, id: generateId('HARM') }));
    }, []); // Run once on mount

    const renderCauseStep = () => (
        <div className="wizard-step">
            <h4>Step 1: Cause (P1)</h4>
            <div className="form-group mb-2">
                <div className="radio-group">
                    <label><input type="radio" checked={causeData.mode === 'new'} onChange={() => setCauseData({ ...causeData, mode: 'new', id: generateId('CAUSE'), title: '', probability: 'Medium' })} /> New Cause</label>
                    <label><input type="radio" checked={causeData.mode === 'existing'} onChange={() => setCauseData({ ...causeData, mode: 'existing', id: '', title: '', probability: '' })} /> Link Existing Condition</label>
                </div>
            </div>

            {causeData.mode === 'existing' ? (
                <div className="form-group">
                    <select
                        value={causeData.id}
                        onChange={(e) => {
                            const selected = causes.find(c => c.id === e.target.value);
                            if (selected) {
                                setCauseData({ ...causeData, id: selected.id, title: selected.title, probability: selected.probability });
                            }
                        }}
                        className="full-width"
                    >
                        <option value="">Select Existing Cause...</option>
                        {causes.map(c => <option key={c.id} value={c.id}>{c.title} (P1: {c.probability})</option>)}
                    </select>
                </div>
            ) : (
                <>
                    <div className="form-group">
                        <label>Title</label>
                        <input value={causeData.title} onChange={e => setCauseData({ ...causeData, title: e.target.value })} className="full-width" autoFocus />
                    </div>
                    <div className="form-group">
                        <label>Probability (P1)</label>
                        <select value={causeData.probability} onChange={e => setCauseData({ ...causeData, probability: e.target.value })} className="full-width">
                            <option>High</option><option>Medium</option><option>Low</option>
                        </select>
                    </div>
                </>
            )}
        </div>
    );

    const renderHazardStep = () => (
        <div className="wizard-step">
            <h4>Step 2: Hazardous Situation (P2)</h4>
            <div className="form-group mb-2">
                <div className="radio-group">
                    <label><input type="radio" checked={hazardData.mode === 'new'} onChange={() => setHazardData({ ...hazardData, mode: 'new', id: generateId('HAZ'), title: '', severity: 'Medium', p2: 'Medium' })} /> New Hazard</label>
                    <label><input type="radio" checked={hazardData.mode === 'existing'} onChange={() => setHazardData({ ...hazardData, mode: 'existing' })} /> Link Existing Hazard</label>
                </div>
            </div>

            {hazardData.mode === 'existing' ? (
                <div className="form-group">
                    <select
                        value={hazardData.id}
                        onChange={(e) => {
                            const selected = hazards.find(h => h.id === e.target.value);
                            if (selected) {
                                setHazardData({ ...hazardData, id: selected.id, title: selected.title, severity: selected.severity, p2: selected.p2 || 'Medium' });
                            }
                        }}
                        className="full-width"
                    >
                        <option value="">Select Existing Hazard...</option>
                        {hazards.map(h => <option key={h.id} value={h.id}>{h.title} (Sev: {h.severity})</option>)}
                    </select>
                </div>
            ) : (
                <>
                    <div className="form-group">
                        <label>Title</label>
                        <input value={hazardData.title} onChange={e => setHazardData({ ...hazardData, title: e.target.value })} className="full-width" autoFocus />
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Severity</label>
                            <select value={hazardData.severity} onChange={e => setHazardData({ ...hazardData, severity: e.target.value })} className="full-width">
                                <option>High</option><option>Medium</option><option>Low</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Probability (P2)</label>
                            <small className="help-text">Prob. of Hazard leading to Harm</small>
                            <select value={hazardData.p2} onChange={e => setHazardData({ ...hazardData, p2: e.target.value })} className="full-width">
                                <option>High</option><option>Medium</option><option>Low</option>
                            </select>
                        </div>
                    </div>
                </>
            )}
        </div>
    );

    const renderHarmStep = () => (
        <div className="wizard-step">
            <h4>Step 3: Effect / Harm</h4>
            <div className="form-group mb-2">
                <div className="radio-group">
                    <label><input type="radio" checked={harmData.mode === 'new'} onChange={() => setHarmData({ ...harmData, mode: 'new', id: generateId('HARM'), title: '', severity: 'Medium' })} /> New Harm</label>
                    <label><input type="radio" checked={harmData.mode === 'existing'} onChange={() => setHarmData({ ...harmData, mode: 'existing' })} /> Link Existing Harm</label>
                </div>
            </div>

            {harmData.mode === 'existing' ? (
                <div className="form-group">
                    <select
                        value={harmData.id}
                        onChange={(e) => {
                            const selected = harms.find(h => h.id === e.target.value);
                            if (selected) {
                                setHarmData({ ...harmData, id: selected.id, title: selected.title, severity: selected.severity });
                            }
                        }}
                        className="full-width"
                    >
                        <option value="">Select Existing Harm...</option>
                        {harms.map(h => <option key={h.id} value={h.id}>{h.title} (Sev: {h.severity})</option>)}
                    </select>
                </div>
            ) : (
                <>
                    <div className="form-group">
                        <label>Title</label>
                        <input value={harmData.title} onChange={e => setHarmData({ ...harmData, title: e.target.value })} className="full-width" autoFocus />
                    </div>
                    <div className="form-group">
                        <label>Severity</label>
                        <select value={harmData.severity} onChange={e => setHarmData({ ...harmData, severity: e.target.value })} className="full-width">
                            <option>High</option><option>Medium</option><option>Low</option>
                        </select>
                    </div>
                </>
            )}
        </div>
    );

    const customFooter = (
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <button type="button" onClick={onCancel} className="cancel-btn">Cancel</button>
            <div>
                {step > 1 && <button type="button" onClick={() => setStep(step - 1)} className="secondary-btn" style={{ marginRight: '10px' }}>Back</button>}
                {step < 3 ? (
                    <button type="button" onClick={() => setStep(step + 1)} className="submit-btn" disabled={
                        (step === 1 && causeData.mode === 'existing' && !causeData.id) ||
                        (step === 2 && hazardData.mode === 'existing' && !hazardData.id)
                    }>Next</button>
                ) : (
                    <button type="button" onClick={handleSave} className="submit-btn" disabled={harmData.mode === 'existing' && !harmData.id}>Save Entry</button>
                )}
            </div>
        </div>
    );

    return (
        <FormModal
            title="Add Risk Entry"
            onClose={onCancel}
            customFooter={customFooter}
            className="risk-entry-modal"
        >
            <div className="steps-indicator" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', fontSize: '0.9em', color: '#666' }}>
                <span style={{ fontWeight: step === 1 ? 'bold' : 'normal', color: step === 1 ? '#007bff' : 'inherit' }}>1. Cause</span>
                <span style={{ fontWeight: step === 2 ? 'bold' : 'normal', color: step === 2 ? '#007bff' : 'inherit' }}>2. Hazard</span>
                <span style={{ fontWeight: step === 3 ? 'bold' : 'normal', color: step === 3 ? '#007bff' : 'inherit' }}>3. Harm</span>
            </div>

            {step === 1 && renderCauseStep()}
            {step === 2 && renderHazardStep()}
            {step === 3 && renderHarmStep()}

        </FormModal>
    );
}

export default RiskEntryModal;

