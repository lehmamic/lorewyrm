import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookOpen, Skull } from 'lucide-react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandHighlight,
  CommandInput,
  CommandItem,
  CommandList,
} from './command';

function Items({ onSelect }: { onSelect: (value: string) => void }) {
  return (
    <>
      <CommandInput placeholder="Search…" aria-label="Search" />
      <CommandList>
        <CommandEmpty>No results</CommandEmpty>
        <CommandGroup heading="Compendium">
          <CommandItem value="Bandit" icon={<Skull aria-hidden />} onSelect={onSelect}>
            Bandit
          </CommandItem>
          <CommandItem value="Fireball" icon={<BookOpen aria-hidden />} onSelect={onSelect}>
            Fireball
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </>
  );
}

describe('Command', () => {
  it('filters items by the query', async () => {
    render(
      <Command label="Search">
        <Items onSelect={vi.fn()} />
      </Command>,
    );

    await userEvent.type(screen.getByRole('combobox', { name: 'Search' }), 'fire');

    await waitFor(() => expect(screen.queryByRole('option', { name: 'Bandit' })).not.toBeInTheDocument());
    expect(screen.getByRole('option', { name: 'Fireball' })).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    render(
      <Command label="Search">
        <Items onSelect={vi.fn()} />
      </Command>,
    );

    await userEvent.type(screen.getByRole('combobox', { name: 'Search' }), 'zzz');

    expect(await screen.findByText('No results')).toBeInTheDocument();
  });

  it('selects with the arrow keys and Enter', async () => {
    const onSelect = vi.fn();
    render(
      <Command label="Search">
        <Items onSelect={onSelect} />
      </Command>,
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Search' }));
    await userEvent.keyboard('{ArrowDown}');

    expect(screen.getByRole('option', { name: 'Fireball' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Enter}');

    expect(onSelect).toHaveBeenCalledWith('Fireball');
  });

  it('shows a description and highlighted letters without splitting the name', async () => {
    const { container } = render(
      <Command label="Search" shouldFilter={false}>
        <CommandInput start={<span>Switch theme</span>} />
        <CommandList>
          <CommandItem value="bandit" description="Humanoid">
            <CommandHighlight text="Bandit" positions={[0, 1, 4]} />
          </CommandItem>
        </CommandList>
      </Command>,
    );

    expect(screen.getByText('Switch theme')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Bandit Humanoid' })).toBeInTheDocument();
    expect([...container.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['Ba', 'i']);
    await expectNoAxeViolations(container);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <Command label="Search">
        <Items onSelect={vi.fn()} />
      </Command>,
    );

    await expectNoAxeViolations(container);
  });
});

describe('CommandDialog', () => {
  it('opens as a named dialog with the input focused and closes on Escape', async () => {
    const onOpenChange = vi.fn();
    render(
      <CommandDialog
        defaultOpen
        title="Command Palette"
        onOpenChange={onOpenChange}
        footer={<CommandFooter hints={[{ keys: ['↑', '↓'], label: 'Navigate' }]} />}
      >
        <Items onSelect={vi.fn()} />
      </CommandDialog>,
    );

    expect(await screen.findByRole('dialog', { name: 'Command Palette' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Command Palette' })).toHaveFocus();
    expect(screen.getByText('Navigate')).toBeInTheDocument();

    await expectNoAxeViolations(document.body);

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps open when Escape is handled and returns the focus on close', async () => {
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => event.preventDefault());
    const dialog = (open: boolean) => (
      <>
        <button type="button">Opener</button>
        <CommandDialog open={open} title="Command Palette" onEscapeKeyDown={onEscapeKeyDown}>
          <Items onSelect={vi.fn()} />
        </CommandDialog>
      </>
    );
    const { rerender } = render(dialog(false));
    screen.getByRole('button', { name: 'Opener' }).focus();

    rerender(dialog(true));
    await userEvent.keyboard('{Escape}');

    expect(onEscapeKeyDown).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    rerender(dialog(false));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Opener' })).toHaveFocus());
  });
});

describe('focus after closing CommandDialog', () => {
  function Example({ hasNewFocus }: { hasNewFocus: boolean }) {
    const [isOpen, setIsOpen] = useState(false);
    const target = useRef<HTMLInputElement>(null);

    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        <input ref={target} aria-label="Target" />
        <CommandDialog open={isOpen} onOpenChange={setIsOpen} title="Commands">
          <button
            type="button"
            onClick={() => {
              flushSync(() => setIsOpen(false));
              if (hasNewFocus) {
                target.current?.focus();
              }
            }}
          >
            Run
          </button>
        </CommandDialog>
      </>
    );
  }

  it.each([
    [false, 'returns to where it was', () => screen.getByRole('button', { name: 'Open' })],
    [true, 'stays where the command put it', () => screen.getByRole('textbox', { name: 'Target' })],
  ])('%s: %s', async (hasNewFocus, _name, expected) => {
    const user = userEvent.setup();
    render(<Example hasNewFocus={hasNewFocus} />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(expected()).toHaveFocus());
  });
});
