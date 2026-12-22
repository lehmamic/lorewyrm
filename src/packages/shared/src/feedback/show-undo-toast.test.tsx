import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@lorewyrm/design-system';

import { showUndoToast, undoToastDuration } from './show-undo-toast';

function renderToaster() {
  return render(<Toaster regionLabel="Notifications" closeLabel="Dismiss" />);
}

describe('showUndoToast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls onUndo once when Undo is clicked and closes the toast', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    renderToaster();

    act(() => {
      showUndoToast({ title: 'Goblin deleted', undoLabel: 'Undo', onUndo });
    });
    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('does not call onUndo when the toast times out', async () => {
    vi.useFakeTimers();
    const onUndo = vi.fn();
    renderToaster();

    act(() => {
      showUndoToast({ title: 'Goblin deleted', undoLabel: 'Undo', onUndo });
    });
    expect(screen.getByText('Goblin deleted')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(undoToastDuration + 2000);
    });

    expect(screen.queryByText('Goblin deleted')).not.toBeInTheDocument();
    expect(onUndo).not.toHaveBeenCalled();
  });

  it('does not call onUndo when the toast is dismissed', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    renderToaster();

    act(() => {
      showUndoToast({ title: 'Goblin deleted', undoLabel: 'Undo', onUndo });
    });
    await user.click(await screen.findByRole('button', { name: 'Dismiss' }));

    expect(onUndo).not.toHaveBeenCalled();
  });
});
