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

  it('keeps a link in its name apart from the pips', async () => {
    const user = userEvent.setup();
    const onUsedChange = vi.fn();
    const onOpen = vi.fn();
    const link = (
      <button type="button" onClick={onOpen}>
        Level 1
      </button>
    );
    const { container } = render(<Pips {...props} shownLabel={link} onUsedChange={onUsedChange} />);

    await user.tab();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Level 1' }));
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onUsedChange).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Level 1: 2 of 3 left' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows a note between its name and the pips and leaves the name of the group plain', async () => {
    const { container } = render(<Pips {...props} note="Chosen: Entangle." />);

    const group = screen.getByRole('group', { name: 'Level 1: 2 of 3 left' });
    expect(group).toHaveTextContent('Level 12 of 3 leftChosen: Entangle.');
    await expectNoAxeViolations(container);
  });

  it('only shows the state without a handler', async () => {
    const { container } = render(<Pips {...props} />);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-used]')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });
});
