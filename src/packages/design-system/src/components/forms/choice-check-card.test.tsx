import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ChoiceCheckCard } from './choice-check-card';

describe('ChoiceCheckCard', () => {
  it('toggles by click and by space', async () => {
    const onCheckedChange = vi.fn();
    render(<ChoiceCheckCard title="Grapnel" description="Three hooks." onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole('checkbox', { name: 'Grapnel' });

    await userEvent.click(screen.getByText('Three hooks.'));
    expect(box).toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);

    await userEvent.keyboard(' ');
    expect(box).not.toBeChecked();
  });

  it('describes itself with facts, text, origin and reason, and is not chosen while locked', async () => {
    const onCheckedChange = vi.fn();
    const { container } = render(
      <ChoiceCheckCard
        title="Guild coat"
        facts="2 kg"
        description="Warm."
        note="From the guild."
        lockedReason="Already yours."
        onCheckedChange={onCheckedChange}
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'Guild coat' });

    expect(box).toHaveAccessibleDescription('2 kg Warm. From the guild. Already yours.');
    expect(box).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByText('Guild coat'));
    await userEvent.keyboard(' ');
    expect(box).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('keeps a button in the footer apart from the choice', async () => {
    const onCheckedChange = vi.fn();
    const onMore = vi.fn();
    const { container } = render(
      <ChoiceCheckCard
        title="Rope"
        footer={
          <button type="button" onClick={onMore}>
            More
          </button>
        }
        onCheckedChange={onCheckedChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'More' }));

    expect(onMore).toHaveBeenCalledOnce();
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox')).toHaveAccessibleName('Rope');
    expect(screen.getByRole('button').closest('label')).toBeNull();
    await expectNoAxeViolations(container);
  });
});
