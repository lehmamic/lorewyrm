import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Field } from './field';
import { Select, SelectRoot, SelectTrigger } from './select';

const options = [
  { value: 'common', label: 'Common' },
  { value: 'rare', label: 'Rare' },
  {
    label: 'Magic',
    options: [
      { value: 'legendary', label: 'Legendary' },
      { value: 'artifact', label: 'Artifact', disabled: true },
    ],
  },
];

describe('Select', () => {
  it('shows the placeholder until a value is picked', () => {
    render(<Select aria-label="Rarity" options={options} placeholder="Pick a rarity…" />);

    expect(screen.getByRole('combobox', { name: 'Rarity' })).toHaveTextContent('Pick a rarity…');
  });

  it('opens with the keyboard and picks an option', async () => {
    const onValueChange = vi.fn();
    render(<Select aria-label="Rarity" options={options} placeholder="Pick…" onValueChange={onValueChange} />);

    await userEvent.tab();
    await userEvent.keyboard('{Enter}');

    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await userEvent.keyboard('{ArrowDown}{Enter}');

    expect(onValueChange).toHaveBeenCalledWith('rare');
    expect(screen.getByRole('combobox', { name: 'Rarity' })).toHaveTextContent('Rare');
  });

  it('picks with the pointer and renders groups', async () => {
    const onValueChange = vi.fn();
    render(<Select aria-label="Rarity" options={options} onValueChange={onValueChange} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Rarity' }));

    expect(screen.getByText('Magic')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Artifact' })).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(screen.getByRole('option', { name: 'Legendary' }));

    expect(onValueChange).toHaveBeenCalledWith('legendary');
  });

  it('takes the focus when the mouse opens it', () => {
    const onFocus = vi.fn();
    render(
      <SelectRoot>
        <SelectTrigger aria-label="Rarity" onFocus={onFocus} />
      </SelectRoot>,
    );

    fireEvent.pointerDown(screen.getByRole('combobox', { name: 'Rarity' }), { button: 0, pointerType: 'mouse' });

    expect(onFocus).toHaveBeenCalledOnce();
  });

  it('takes its label and error from a Field', () => {
    render(
      <Field label="Rarity" error="Pick one">
        <Select options={options} />
      </Field>,
    );

    expect(screen.getByRole('combobox', { name: 'Rarity' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <Field label="Rarity">
        <Select options={options} defaultValue="rare" />
      </Field>,
    );

    await expectNoAxeViolations(container);
  });
});
