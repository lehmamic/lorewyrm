import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { DicePool } from './dice-pool';

describe('DicePool', () => {
  it('rolls and announces the result', async () => {
    const onRoll = vi.fn();
    const props = { label: 'Firearms', count: 8, countLabel: '8 dice', rollLabel: 'Roll', onRoll };
    const { container, rerender } = render(<DicePool {...props} />);

    await userEvent.click(screen.getByRole('button', { name: 'Roll Firearms' }));
    expect(onRoll).toHaveBeenCalledTimes(1);

    const dice = [
      { value: 6, isHit: true },
      { value: 2, isHit: false },
    ];
    rerender(<DicePool {...props} dice={dice} resultLabel="1 hit" />);

    expect(screen.getByText('1 hit')).toHaveAttribute('aria-live', 'polite');
    expect(container.querySelectorAll('[data-hit]')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('keeps a link in its name apart from the roll', async () => {
    const onRoll = vi.fn();
    const { container } = render(
      <DicePool
        label="Firearms"
        shownLabel={<a href="#rule">Firearms</a>}
        count={8}
        countLabel="8 dice"
        rollLabel="Roll"
        onRoll={onRoll}
      />,
    );

    await userEvent.click(screen.getByRole('link', { name: 'Firearms' }));
    expect(onRoll).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Firearms' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('cannot roll an empty pool and shows no button without a handler', () => {
    const props = { label: 'Magic', count: 0, countLabel: '0 dice', rollLabel: 'Roll' };
    const { rerender } = render(<DicePool {...props} onRoll={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Roll Magic' })).toBeDisabled();

    rerender(<DicePool {...props} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
