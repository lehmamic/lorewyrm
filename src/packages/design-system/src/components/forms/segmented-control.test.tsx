import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tone } from '../core/tone';
import { SegmentedControl } from './segmented-control';
import { ToggleChip, ToggleChipGroup, ToggleChipGroupItem } from './toggle-chip';

const options = [
  { value: 'read', label: 'Read' },
  { value: 'edit', label: 'Edit' },
];

describe('SegmentedControl', () => {
  it('selects with click and keeps one value', async () => {
    const onValueChange = vi.fn();
    render(<SegmentedControl aria-label="Mode" options={options} defaultValue="read" onValueChange={onValueChange} />);

    await userEvent.click(screen.getByRole('radio', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Edit' }));

    expect(screen.getByRole('radio', { name: 'Edit' })).toHaveAttribute('aria-checked', 'true');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('edit');
  });

  it('moves focus with the arrow keys', async () => {
    render(<SegmentedControl aria-label="Mode" options={options} defaultValue="read" />);

    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');

    expect(screen.getByRole('radio', { name: 'Edit' })).toHaveFocus();
  });
});

describe('ToggleChip', () => {
  it('toggles pressed state', async () => {
    render(<ToggleChip tone={Tone.Npc}>NPCs</ToggleChip>);

    await userEvent.click(screen.getByRole('button', { name: 'NPCs' }));

    expect(screen.getByRole('button', { name: 'NPCs' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('collects several values in a group', async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleChipGroup aria-label="Filter" onValueChange={onValueChange}>
        <ToggleChipGroupItem value="spell">Spells</ToggleChipGroupItem>
        <ToggleChipGroupItem value="item">Items</ToggleChipGroupItem>
      </ToggleChipGroup>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Spells' }));
    await userEvent.click(screen.getByRole('button', { name: 'Items' }));

    expect(onValueChange).toHaveBeenLastCalledWith(['spell', 'item']);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <SegmentedControl aria-label="Mode" options={options} defaultValue="read" />
        <ToggleChipGroup aria-label="Filter" defaultValue={['spell']}>
          <ToggleChipGroupItem value="spell" tone={Tone.Spell}>
            Spells
          </ToggleChipGroupItem>
          <ToggleChipGroupItem value="item">Items</ToggleChipGroupItem>
        </ToggleChipGroup>
      </>,
    );

    await expectNoAxeViolations(container);
  });
});
