import React, { useState, useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import Modal from './Modal';
import './FormModal.css';

/**
 * A standardized Modal wrapper for forms.
 * Handles:
 * - "Unsaved Changes" protection via useBlocker
 * - Standardized Save/Cancel footer
 * - Form submission via external button
 */
function FormModal({
    title,
    onClose,
    onSave,
    isDirty = false,
    children,
    submitLabel = 'Save',
    isSubmitting = false,
    customFooter = null,
    className = '',
    // Unique ID for the form element to link with submit button
    formId = 'form-modal-form',
    // Optional content to render on the left side of the footer
    extraFooterContent = null
}) {
    const [showConfirmDiscard, setShowConfirmDiscard] = useState(false);

    // Block navigation if dirty
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            isDirty && currentLocation.pathname !== nextLocation.pathname
    );

    useEffect(() => {
        if (blocker.state === 'blocked') {
            setShowConfirmDiscard(true);
        }
    }, [blocker]);

    useEffect(() => {
        // Handle window close/refresh
        const handleBeforeUnload = (e) => {
            if (isDirty) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isDirty]);

    const handleConfirmDiscard = () => {
        if (blocker.state === 'blocked') {
            blocker.proceed();
        } else {
            // Close without saving
            onClose();
        }
    };

    const handleCancelDiscard = () => {
        if (blocker.state === 'blocked') {
            blocker.reset();
        }
        setShowConfirmDiscard(false);
    };

    const closeAttempt = () => {
        if (isDirty) {
            setShowConfirmDiscard(true);
        } else {
            onClose();
        }
    };

    if (showConfirmDiscard) {
        return (
            <Modal
                title="Unsaved Changes"
                onClose={handleCancelDiscard}
                className="confirm-modal"
                footer={
                    <>
                        <button className="btn btn-danger" onClick={handleConfirmDiscard} style={{ marginRight: '10px' }}>
                            Discard Changes
                        </button>
                        <button className="btn btn-secondary" onClick={handleCancelDiscard}>
                            Keep Editing
                        </button>
                    </>
                }
            >
                <p>You have unsaved changes. Are you sure you want to discard them?</p>
            </Modal>
        );
    }

    const defaultFooter = (
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
            <div>
                {extraFooterContent}
            </div>
            <div>
                <button type="button" className="btn btn-secondary" onClick={closeAttempt} disabled={isSubmitting}>
                    Cancel
                </button>
                <button
                    type="submit"
                    form={formId}
                    className="btn btn-primary"
                    disabled={isSubmitting} // We don't force dirty check here to allow saving if form state management is outside
                    style={{ marginLeft: '10px' }}
                >
                    {submitLabel}
                </button>
            </div>
        </div>
    );

    return (
        <Modal
            title={title}
            onClose={closeAttempt}
            className={`form-modal ${className}`}
            footer={customFooter || defaultFooter}
        >
            {/* If customFooter is used, we assume the children might handle their own form tag or the custom footer interacts with it. 
                But providing a form tag is generally safe. */}
            <form
                id={formId}
                className="standard-form"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (onSave) onSave(e);
                }}
            >
                {children}
            </form>
        </Modal>
    );
}

export default FormModal;
