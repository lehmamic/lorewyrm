import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe';
import { Combobox } from './combobox';

const options = [
  { value: 'goblin', label: 'Goblin', group: 'Monsters' },
  { value: 'bandit', label: 'Bandit', group: 'Monsters' },
  { value: 'mira', label: 'Mira', group: 'NPCs', keywords: ['innkeeper'] },
];

function renderCombobox(props: Partial<Parameters<typeof Combobox>[0]> = {}) {
  return render(
    <Combobox
      aria-label="Target"
      options={options}
      placeholder="Pick a target…"
      searchPlaceholder="Search targets…"
      emptyText="Nothing found"
      {...props}
    />,
  );
}

describe('Combobox', () => {
  it('filters by label and keyword and picks with the keyboard', async () => {
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });

    await userEvent.click(screen.getByRole('combobox', { name: 'Target' }));
    await userEvent.keyboard('innk');

    expect(screen.queryByRole('option', { name: 'Goblin' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Mira' })).toBeInTheDocument();

    await userEvent.keyboard('{Enter}');

    expect(onValueChange).toHaveBeenCalledWith('mira');
    expect(screen.getByRole('combobox', { name: 'Target' })).toHaveTextContent('Mira');
  });

  it('moves through the options with the arrow keys', async () => {
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });

    await userEvent.click(screen.getByRole('combobox', { name: 'Target' }));
    await userEvent.keyboard('{ArrowDown}{Enter}');

    expect(onValueChange).toHaveBeenCalledWith('bandit');
  });

  it('shows the empty text when nothing matches', async () => {
    renderCombobox();

    await userEvent.click(screen.getByRole('combobox', { name: 'Target' }));
    await userEvent.keyboard('zzz');

    expect(screen.getByText('Nothing found')).toBeInTheDocument();
  });

  it('offers to create a missing entry', async () => {
    const onCreate = vi.fn();
    renderCombobox({ onCreate, createLabel: (query) => `Create “${query}”` });

    await userEvent.click(screen.getByRole('combobox', { name: 'Target' }));
    await userEvent.keyboard('Owlbear');
    await userEvent.click(screen.getByRole('option', { name: 'Create “Owlbear”' }));

    expect(onCreate).toHaveBeenCalledWith('Owlbear');
  });

  it('closes with escape and returns focus to the trigger', async () => {
    renderCombobox();

    const trigger = screen.getByRole('combobox', { name: 'Target' });
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('has no axe violations when open', async () => {
    const { baseElement } = renderCombobox({ defaultValue: 'goblin' });

    await userEvent.click(screen.getByRole('combobox', { name: 'Target' }));

    await expectNoAxeViolations(baseElement);
  });
});
