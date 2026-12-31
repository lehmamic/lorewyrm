import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { HitPointBar } from './hit-point-bar';

describe('HitPointBar', () => {
  it('shows current, maximum and temporary hit points', async () => {
    const { container } = render(
      <HitPointBar
        label="Hit Points"
        current={7}
        max={31}
        valueLabel="7 of 31, 5 temporary"
        temporary={{ points: 5, label: '+5 temporary', action: <button type="button">Remove</button> }}
      />,
    );

    expect(screen.getByRole('progressbar', { name: 'Hit Points' })).toHaveAttribute(
      'aria-valuetext',
      '7 of 31, 5 temporary',
    );
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(container.querySelector('[data-temporary]')).toHaveAttribute('aria-hidden', 'true');
    expect(container).toHaveTextContent('7/ 31+5 temporaryRemove');
    await expectNoAxeViolations(container);
  });

  it('shows a link in place of its name and keeps the name of the meter', async () => {
    const { container } = render(
      <HitPointBar
        label="Hit Points"
        shownLabel={<a href="#rule">Hit Points</a>}
        current={7}
        max={31}
        valueLabel="7"
      />,
    );

    expect(screen.getByRole('link', { name: 'Hit Points' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Hit Points' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('leaves out temporary hit points when there are none', () => {
    const { container } = render(<HitPointBar label="Hit Points" current={0} max={0} valueLabel="0 of 0" />);

    expect(container).not.toHaveTextContent('temporary');
    expect(container.querySelector('[data-temporary]')).toBeNull();
  });
});
