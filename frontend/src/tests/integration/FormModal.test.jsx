import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import FormModal from '../../components/common/FormModal';

const TestComponent = ({ isDirty = false, onSave = () => { }, onClose = () => { } }) => {
    return (
        <FormModal
            title="Test Modal"
            onClose={onClose}
            onSave={onSave}
            isDirty={isDirty}
            submitLabel="Save"
        >
            <p>Modal Content</p>
        </FormModal>
    );
};

describe('FormModal', () => {
    const renderWithRouter = (ui) => {
        const router = createMemoryRouter([
            {
                path: '/',
                element: ui
            }
        ]);
        return render(<RouterProvider router={router} />);
    };

    it('renders correctly with appropriate button classes', () => {
        renderWithRouter(<TestComponent />);
        expect(screen.getByText('Test Modal')).toBeInTheDocument();
        expect(screen.getByText('Modal Content')).toBeInTheDocument();

        const saveButton = screen.getByText('Save').closest('button');
        const cancelButton = screen.getByText('Cancel').closest('button');

        expect(saveButton).toHaveClass('btn', 'btn-primary');
        expect(cancelButton).toHaveClass('btn', 'btn-secondary');
    });

    it('calls onSave when save button clicked', () => {
        const handleSave = vi.fn();
        renderWithRouter(<TestComponent onSave={handleSave} />);
        fireEvent.click(screen.getByText('Save'));
        expect(handleSave).toHaveBeenCalled();
    });

    it('calls onClose when cancel button clicked if NOT dirty', () => {
        const handleClose = vi.fn();
        renderWithRouter(<TestComponent onClose={handleClose} isDirty={false} />);
        fireEvent.click(screen.getByText('Cancel'));
        expect(handleClose).toHaveBeenCalled();
    });

    it('shows unsaved changes warning when cancel clicked if dirty', async () => {
        const handleClose = vi.fn();
        renderWithRouter(<TestComponent onClose={handleClose} isDirty={true} />);

        fireEvent.click(screen.getByText('Cancel'));

        // Modal should NOT close yet
        expect(handleClose).not.toHaveBeenCalled();

        // Warning should appear
        // Warning should appear (header and body text)
        expect(screen.getAllByText(/Unsaved Changes/i).length).toBeGreaterThan(0);
        expect(screen.getByText(/discard them/i)).toBeInTheDocument();
    });

    it('discards changes when confirmed', async () => {
        const handleClose = vi.fn();
        renderWithRouter(<TestComponent onClose={handleClose} isDirty={true} />);

        // Trigger warning
        fireEvent.click(screen.getByText('Cancel'));

        // Click "Discard Changes"
        fireEvent.click(screen.getByText('Discard Changes'));

        expect(handleClose).toHaveBeenCalled();
    });

    it('keeps editing when cancelled from warning', async () => {
        const handleClose = vi.fn();
        renderWithRouter(<TestComponent onClose={handleClose} isDirty={true} />);

        // Trigger warning
        fireEvent.click(screen.getByText('Cancel'));

        // Click "Keep Editing"
        fireEvent.click(screen.getByText('Keep Editing'));

        expect(handleClose).not.toHaveBeenCalled();
        expect(screen.queryByText(/Unsaved Changes/i)).not.toBeInTheDocument();
    });
});
