import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tone } from '../core/tone';
import { dismissToast, toast } from './toast-store';
import { Toaster } from './toaster';

describe('Toaster', () => {
  it('shows a toast and dismisses it with the close button', async () => {
    render(<Toaster closeLabel="Close" regionLabel="Notifications" />);

    act(() => {
      toast({ title: 'Session saved', description: 'Session 12 is stored.', tone: Tone.Success });
    });

    expect(await screen.findByText('Session saved')).toBeInTheDocument();
    expect(screen.getByText('Session 12 is stored.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByText('Session saved')).not.toBeInTheDocument());
  });

  it('runs the action', async () => {
    const onClick = vi.fn();
    render(<Toaster regionLabel="Notifications" />);

    act(() => {
      toast({ title: 'Monster removed', action: { label: 'Undo', onClick } });
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('dismisses a toast by id', async () => {
    render(<Toaster regionLabel="Notifications" />);

    let id = '';
    act(() => {
      id = toast({ title: 'Uploading' });
    });
    expect(await screen.findByText('Uploading')).toBeInTheDocument();

    act(() => dismissToast(id));

    await waitFor(() => expect(screen.queryByText('Uploading')).not.toBeInTheDocument());
  });

  it('replaces the toast with the same id and announces an equal text again', async () => {
    render(<Toaster regionLabel="Notifications" />);
    const announcements = () =>
      screen.queryAllByRole('status').filter((status) => status.textContent.includes('Attack: 17'));

    act(() => {
      toast({ id: 'roll', title: 'Attack: 17' });
    });
    await waitFor(() => expect(announcements()).toHaveLength(1));
    await waitFor(() => expect(announcements()).toHaveLength(0), { timeout: 2000 });

    act(() => {
      toast({ id: 'roll', title: 'Attack: 17' });
    });

    await waitFor(() => expect(announcements()).toHaveLength(1));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    act(() => {
      toast({ id: 'roll', title: 'Damage: 6' });
    });

    expect(await screen.findByRole('listitem')).toHaveTextContent('Damage: 6');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    act(() => dismissToast('roll'));
  });

  it('restarts the time of a replaced toast', () => {
    vi.useFakeTimers();
    render(<Toaster regionLabel="Notifications" duration={1000} />);
    const advance = (milliseconds: number) => {
      act(() => {
        vi.advanceTimersByTime(milliseconds);
      });
    };

    act(() => {
      toast({ id: 'timed', title: 'First roll' });
    });
    advance(800);
    act(() => {
      toast({ id: 'timed', title: 'Second roll' });
    });
    advance(800);
    expect(screen.getByRole('listitem')).toHaveTextContent('Second roll');

    advance(300);
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('keeps a toast that replaces one that is still closing', () => {
    vi.useFakeTimers();
    render(<Toaster regionLabel="Notifications" />);

    act(() => {
      toast({ id: 'closing', title: 'Old' });
    });
    act(() => dismissToast('closing'));
    act(() => {
      toast({ id: 'closing', title: 'New' });
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByRole('listitem')).toHaveTextContent('New');
    act(() => dismissToast('closing'));
    act(() => {
      vi.runAllTimers();
    });
    vi.useRealTimers();
  });

  it('has no close button without closeLabel', async () => {
    render(<Toaster regionLabel="Notifications" />);

    act(() => {
      toast({ title: 'Plain' });
    });

    expect(await screen.findByText('Plain')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { baseElement } = render(<Toaster closeLabel="Close" regionLabel="Notifications" />);

    act(() => {
      toast({ title: 'Saved', tone: Tone.Success });
    });
    await screen.findByText('Saved');

    await expectNoAxeViolations(baseElement);
  });
});
