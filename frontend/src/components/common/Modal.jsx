import React, { useEffect } from 'react';
import './Modal.css';

/**
 * Reusable Modal Component
 * 
 * @param {boolean} isOpen - Whether the modal is visible (optional if conditionally rendered by parent)
 * @param {string} title - Modal title
 * @param {Function} onClose - Handler for closing the modal (from header X or Esc)
 * @param {React.ReactNode} children - Modal content (Body)
 * @param {React.ReactNode} footer - Modal footer content (Buttons)
 * @param {string} className - Optional custom class for modal content
 */
function Modal({ title, onClose, children, footer, className = '' }) {
    // Lock body scroll when open
    useEffect(() => {
        const originalStyle = window.getComputedStyle(document.body).overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = originalStyle;
        };
    }, []);

    // Handle Esc key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation(); // Prevent bubbling if needed
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    // Handle click outside
    const handleOverlayClick = (e) => {
        if (e.target === e.currentTarget) {
            // Optional: Close on overlay click?
            // For now, let's keep it manual close to prevent accidental data loss in forms
            // onClose();
        }
    };

    return (
        <div className="modal-overlay" onMouseDown={handleOverlayClick}>
            <div className={`modal-content ${className}`} role="dialog" aria-modal="true">
                <div className="modal-header">
                    <h3>{title}</h3>
                    <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
                        ×
                    </button>
                </div>

                <div className="modal-body">
                    {children}
                </div>

                {footer && (
                    <div className="modal-footer">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

export default Modal;
