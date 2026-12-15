import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog';

function Example({ onDelete }: { onDelete: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button>Delete Session</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Session?</AlertDialogTitle>
          <AlertDialogDescription>The session log is removed for everyone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={ButtonVariant.Destructive} onClick={onDelete}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

describe('AlertDialog', () => {
  it('opens as an alertdialog and focuses cancel', async () => {
    render(<Example onDelete={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Session' }));

    expect(await screen.findByRole('alertdialog', { name: 'Delete Session?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('runs the action and closes', async () => {
    const onDelete = vi.fn();
    render(<Example onDelete={onDelete} />);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Session' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    expect(onDelete).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('closes on Escape and returns focus', async () => {
    render(<Example onDelete={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'Delete Session' });

    await userEvent.click(trigger);
    await screen.findByRole('alertdialog');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('has no axe violations when open', async () => {
    render(<Example onDelete={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Session' }));
    await screen.findByRole('alertdialog');

    await expectNoAxeViolations(document.body);
  });
});
