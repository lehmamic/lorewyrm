import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookOpen, Skull } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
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
});
