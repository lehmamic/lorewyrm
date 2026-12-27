import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Checkbox } from './checkbox';
import { RadioGroup, RadioGroupItem } from './radio-group';
import { Switch } from './switch';

describe('Checkbox', () => {
  it('toggles when the label is clicked', async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="Secret" onCheckedChange={onCheckedChange} />);

    await userEvent.click(screen.getByText('Secret'));

    expect(screen.getByRole('checkbox', { name: 'Secret' })).toBeChecked();
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('toggles with the space key', async () => {
    render(<Checkbox label="Secret" />);

    await userEvent.tab();
    await userEvent.keyboard(' ');

    expect(screen.getByRole('checkbox', { name: 'Secret' })).toBeChecked();
  });

  it('supports the indeterminate state', () => {
    render(<Checkbox label="All" checked="indeterminate" />);

    expect(screen.getByRole('checkbox', { name: 'All' })).toHaveAttribute('aria-checked', 'mixed');
  });
});

describe('Checkbox with a description', () => {
  it('is named by its label alone', () => {
    render(<Checkbox label="Climbing" description="Up any wall." />);

    expect(screen.getByRole('checkbox', { name: 'Climbing' })).toHaveAccessibleDescription('Up any wall.');
  });
});

describe('RadioGroup', () => {
  it('moves focus with the arrow keys and selects with space', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup aria-label="System" defaultValue="dnd" onValueChange={onValueChange}>
        <RadioGroupItem value="dnd" label="D&D 2024" />
        <RadioGroupItem value="mausritter" label="Mausritter" />
      </RadioGroup>,
    );

    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Mausritter' })).toHaveFocus();

    await userEvent.keyboard(' ');

    expect(screen.getByRole('radio', { name: 'Mausritter' })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith('mausritter');
  });
});

describe('Switch', () => {
  it('toggles via its label', async () => {
    render(<Switch label="Notifications" />);

    await userEvent.click(screen.getByText('Notifications'));

    expect(screen.getByRole('switch', { name: 'Notifications' })).toBeChecked();
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <Checkbox label="Secret" description="Only the DM sees it" />
        <RadioGroup aria-label="System" defaultValue="dnd">
          <RadioGroupItem value="dnd" label="D&D 2024" />
          <RadioGroupItem value="mausritter" label="Mausritter" />
        </RadioGroup>
        <Switch label="Notifications" defaultChecked />
      </>,
    );

    await expectNoAxeViolations(container);
  });
});

describe('Checkbox indeterminate', () => {
  it('shows the indeterminate state when uncontrolled', () => {
    render(<Checkbox label="Some selected" defaultChecked="indeterminate" />);

    const checkbox = screen.getByRole('checkbox', { name: 'Some selected' });

    expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
    expect(checkbox).toHaveAttribute('data-state', 'indeterminate');
  });
});

describe('Checkbox with a locked reason', () => {
  it('stays focusable, says why and ignores label, click and keys', async () => {
    const onCheckedChange = vi.fn();
    const { container } = render(
      <Checkbox
        label="Secret"
        description="Only the DM sees it"
        lockedReason="Not for you."
        onCheckedChange={onCheckedChange}
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'Secret' });

    await userEvent.tab();
    expect(box).toHaveFocus();
    await userEvent.keyboard(' {Enter}');
    await userEvent.click(box);
    await userEvent.click(screen.getByText('Secret'));
    await userEvent.click(screen.getByText('Not for you.'));

    expect(box).toHaveAttribute('aria-disabled', 'true');
    expect(box).toHaveAccessibleDescription('Only the DM sees it Not for you.');
    expect(box).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });
});
