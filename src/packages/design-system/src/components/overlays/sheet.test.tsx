import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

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

  it('opens from below', async () => {
    render(
      <Sheet defaultOpen>
        <SheetContent side={SheetSide.Bottom} aria-describedby={undefined}>
          <SheetTitle>Tools</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    expect(await screen.findByRole('dialog', { name: 'Tools' })).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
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

  it('beside the page it leaves the focus where it is and stays open while the person works', async () => {
    const user = userEvent.setup();
    const page = (isOpen: boolean) => (
      <>
        <input aria-label="Notes" />
        <Sheet open={isOpen} modal={false}>
          <SheetContent keepsFocus aria-describedby={undefined}>
            <SheetTitle>Bandit</SheetTitle>
            <button type="button">Roll</button>
          </SheetContent>
        </Sheet>
      </>
    );
    const { rerender } = render(page(false));
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    await user.click(notes);

    rerender(page(true));
    await screen.findByRole('dialog', { name: 'Bandit' });
    expect(notes).toHaveFocus();
    await user.keyboard('abc');
    expect(notes).toHaveValue('abc');
    await expectNoAxeViolations(document.body);
  });

  it('beside the page only Escape inside the panel closes it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <input aria-label="Notes" />
        <Sheet defaultOpen modal={false}>
          <SheetContent keepsFocus aria-describedby={undefined}>
            <SheetTitle>Bandit</SheetTitle>
            <button type="button">Roll</button>
          </SheetContent>
        </Sheet>
      </>,
    );
    await user.click(screen.getByRole('textbox', { name: 'Notes' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Bandit' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Roll' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('beside the page it also asks the caller about Escape', async () => {
    const user = userEvent.setup();
    const onEscapeKeyDown = vi.fn();
    render(
      <>
        <input aria-label="Notes" />
        <Sheet defaultOpen modal={false}>
          <SheetContent keepsFocus aria-describedby={undefined} onEscapeKeyDown={onEscapeKeyDown}>
            <SheetTitle>Bandit</SheetTitle>
          </SheetContent>
        </Sheet>
      </>,
    );

    await user.click(screen.getByRole('textbox', { name: 'Notes' }));
    await user.keyboard('{Escape}');

    expect(onEscapeKeyDown).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog', { name: 'Bandit' })).toBeInTheDocument();
  });
});
