import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from './sheet';
import { SheetSide } from './sheet-side';

function Example() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button>Open Bandit</Button>
      </SheetTrigger>
      <SheetContent side={SheetSide.Right}>
        <SheetHeader closeLabel="Close Panel">
          <SheetTitle>Bandit</SheetTitle>
          <SheetDescription>Monster</SheetDescription>
        </SheetHeader>
        <SheetBody>Medium humanoid</SheetBody>
      </SheetContent>
    </Sheet>
  );
}

describe('Sheet', () => {
  it('opens as a dialog with title and description', async () => {
    render(<Example />);

    await userEvent.click(screen.getByRole('button', { name: 'Open Bandit' }));

    const sheet = await screen.findByRole('dialog', { name: 'Bandit' });
    expect(sheet).toHaveAccessibleDescription('Monster');
    expect(sheet).toHaveTextContent('Medium humanoid');
  });

  it('closes with the close button and returns focus', async () => {
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Open Bandit' });

    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole('button', { name: 'Close Panel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('closes on Escape', async () => {
    render(<Example />);

    await userEvent.click(screen.getByRole('button', { name: 'Open Bandit' }));
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('has no axe violations when open', async () => {
    render(<Example />);

    await userEvent.click(screen.getByRole('button', { name: 'Open Bandit' }));
    await screen.findByRole('dialog');

    await expectNoAxeViolations(document.body);
  });
});
