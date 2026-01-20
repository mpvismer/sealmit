import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TracePicker from '../../components/common/TracePicker';

// Mock artifacts with fields-based structure (like GenericFormModal uses)
const mockArtifacts = {
    'REQ-001': {
        type: 'requirement_base',
        fields: { id: 'REQ-001', title: 'User Login', description: 'User must be able to login' }
    },
    'REQ-002': {
        type: 'requirement_base',
        fields: { id: 'REQ-002', title: 'Password Reset', description: 'User can reset password' }
    },
    'REQ-003': {
        type: 'requirement_base',
        fields: { id: 'REQ-003', title: 'Session Timeout', description: 'Session expires after inactivity' }
    }
};

describe('TracePicker - Basic Functionality', () => {
    const mockOnAdd = vi.fn();
    const mockOnRemove = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders with label and add button', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
                label="Parents"
            />
        );

        expect(screen.getByText('Parents')).toBeInTheDocument();
        expect(screen.getByText('+ Add Link')).toBeInTheDocument();
    });

    it('shows "No links selected" when empty', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        expect(screen.getByText('No links selected')).toBeInTheDocument();
    });

    it('displays selected artifacts as chips', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={['REQ-001']}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        expect(screen.getByText('User Login')).toBeInTheDocument();
    });

    it('opens popup when Add Link is clicked', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));

        // Search input should appear
        expect(screen.getByPlaceholderText('Search artifacts...')).toBeInTheDocument();
        // Available artifacts should be listed
        expect(screen.getByText('User Login')).toBeInTheDocument();
        expect(screen.getByText('Password Reset')).toBeInTheDocument();
    });

    it('filters artifacts by search term', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));

        const searchInput = screen.getByPlaceholderText('Search artifacts...');
        fireEvent.change(searchInput, { target: { value: 'password' } });

        // Only Password Reset should match
        expect(screen.getByText('Password Reset')).toBeInTheDocument();
        expect(screen.queryByText('User Login')).not.toBeInTheDocument();
    });

    it('calls onAdd when artifact is selected', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));
        fireEvent.click(screen.getByText('User Login'));

        expect(mockOnAdd).toHaveBeenCalledWith('REQ-001');
    });

    it('calls onRemove when chip remove button is clicked', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={['REQ-001']}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        fireEvent.click(screen.getByText('×'));

        expect(mockOnRemove).toHaveBeenCalledWith('REQ-001');
    });

    it('excludes already selected artifacts from options', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={['REQ-001']}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));

        // REQ-001 should not appear in options since it's already selected
        const options = screen.getAllByText(/Password Reset|Session Timeout/);
        expect(options.length).toBe(2);
        // User Login should only appear as chip, not as option
        expect(screen.getAllByText('User Login').length).toBe(1);
    });
});

describe('TracePicker - Single Select Mode (many=false)', () => {
    const mockOnAdd = vi.fn();
    const mockOnRemove = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('closes popup after selection when many=false', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
                many={false}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));
        expect(screen.getByPlaceholderText('Search artifacts...')).toBeInTheDocument();

        fireEvent.click(screen.getByText('User Login'));

        // Popup should close
        expect(screen.queryByPlaceholderText('Search artifacts...')).not.toBeInTheDocument();
    });

    it('also closes popup after selection when many=true (user reopens to add more)', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={mockOnAdd}
                onRemove={mockOnRemove}
                many={true}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));
        fireEvent.click(screen.getByText('User Login'));

        // Popup should close after selection (user reopens to add more)
        expect(screen.queryByPlaceholderText('Search artifacts...')).not.toBeInTheDocument();
    });
});

describe('TracePicker - Keyboard Navigation', () => {
    it('closes popup when Escape is pressed', () => {
        render(
            <TracePicker
                artifacts={mockArtifacts}
                selectedIds={[]}
                onAdd={vi.fn()}
                onRemove={vi.fn()}
            />
        );

        fireEvent.click(screen.getByText('+ Add Link'));
        expect(screen.getByPlaceholderText('Search artifacts...')).toBeInTheDocument();

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(screen.queryByPlaceholderText('Search artifacts...')).not.toBeInTheDocument();
    });
});
