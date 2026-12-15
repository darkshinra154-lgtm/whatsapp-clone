import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Ticks } from '../components/messages/Ticks';
import { Avatar, EmptyState } from '../components/common/ui';

describe('components', () => {
  it('renders the right tick for each message status', () => {
    const { rerender } = render(<Ticks status="sent" />);
    expect(screen.getByLabelText('Sent')).toBeInTheDocument();
    rerender(<Ticks status="delivered" />);
    expect(screen.getByLabelText('Delivered')).toBeInTheDocument();
    rerender(<Ticks status="read" />);
    expect(screen.getByLabelText('Read')).toHaveClass('text-tick');
    rerender(<Ticks status="pending" />);
    expect(screen.getByLabelText('Sending')).toBeInTheDocument();
  });

  it('falls back to initials when there is no photo', () => {
    render(<Avatar user={{ id: '1', name: 'Sara Ahmed' }} />);
    expect(screen.getByText('SA')).toBeInTheDocument();
  });

  it('shows the online dot', () => {
    render(<Avatar user={{ id: '1', name: 'X' }} online />);
    expect(screen.getByLabelText('online')).toBeInTheDocument();
  });

  it('renders empty states', () => {
    render(<EmptyState title="No chats yet" text="Start one" />);
    expect(screen.getByText('No chats yet')).toBeInTheDocument();
  });
});
