import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

function Example() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Rename Campaign</Button>
      </DialogTrigger>
      <DialogContent closeLabel="Close">
        <DialogHeader>
          <DialogTitle>Rename Campaign</DialogTitle>
          <DialogDescription>Choose a new name.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <label>
            Name
            <input name="name" autoComplete="off" />
          </label>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button>Cancel</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('opens from the trigger and focuses the first field', async () => {
    render(<Example />);

    await userEvent.click(screen.getByRole('button', { name: 'Rename Campaign' }));

    const dialog = await screen.findByRole('dialog', { name: 'Rename Campaign' });
    expect(dialog).toHaveAccessibleDescription('Choose a new name.');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Rename Campaign' });

    await userEvent.click(trigger);
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('closes with the close button', async () => {
    render(<Example />);

    await userEvent.click(screen.getByRole('button', { name: 'Rename Campaign' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('renders no close button without a close label', async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Title</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    await screen.findByRole('dialog');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('has no axe violations when open', async () => {
    render(<Example />);

    await userEvent.click(screen.getByRole('button', { name: 'Rename Campaign' }));
    await screen.findByRole('dialog');

    await expectNoAxeViolations(document.body);
  });
});
