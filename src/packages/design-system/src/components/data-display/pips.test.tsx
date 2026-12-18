import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Pips, type PipsProps } from './pips';

const props: PipsProps = {
  label: 'Level 1',
  used: 1,
  max: 3,
  valueLabel: '2 of 3 left',
  pipLabel: (position) => `Slot ${position}`,
};

describe('Pips', () => {
  it('ticks off the next one and takes the last one back', async () => {
    const user = userEvent.setup();
    const onUsedChange = vi.fn();
    const { container } = render(<Pips {...props} onUsedChange={onUsedChange} />);

    expect(screen.getByRole('group', { name: 'Level 1: 2 of 3 left' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Slot 1' })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Slot 3' }));
    expect(onUsedChange).toHaveBeenLastCalledWith(2);
    screen.getByRole('checkbox', { name: 'Slot 1' }).focus();
    await user.keyboard(' ');
    expect(onUsedChange).toHaveBeenLastCalledWith(0);
    await expectNoAxeViolations(container);
  });

  it('only shows the state without a handler', async () => {
    const { container } = render(<Pips {...props} />);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-used]')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });
});
