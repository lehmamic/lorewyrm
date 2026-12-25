import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ToggleChipGroup, ToggleChipGroupItem } from './toggle-chip';

function renderSingle() {
  const onValueChange = vi.fn();
  const { container } = render(
    <ToggleChipGroup type="single" aria-label="Show" defaultValue="all" onValueChange={onValueChange}>
      <ToggleChipGroupItem value="all">All</ToggleChipGroupItem>
      <ToggleChipGroupItem value="attack">Attack</ToggleChipGroupItem>
    </ToggleChipGroup>,
  );
  return { container, onValueChange, user: userEvent.setup() };
}

describe('ToggleChipGroup with a single choice', () => {
  it('chooses one chip with the keyboard and keeps it when it is chosen again', async () => {
    const { container, user, onValueChange } = renderSingle();
    await expectNoAxeViolations(container);

    await user.tab();
    expect(screen.getByRole('radio', { name: 'All' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    await user.keyboard(' ');
    expect(screen.getByRole('radio', { name: 'Attack' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'All' })).not.toBeChecked();

    await user.keyboard(' ');
    expect(screen.getByRole('radio', { name: 'Attack' })).toBeChecked();
    expect(onValueChange.mock.calls).toEqual([['attack']]);
  });
});
