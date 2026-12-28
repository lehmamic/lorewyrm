import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { HitPointMeter } from './hit-point-meter';

describe('HitPointMeter', () => {
  it('names one progress bar and hides the drawing of the temporary points', async () => {
    const { container } = render(
      <HitPointMeter label="Hit Points" current={24} max={31} temporary={12} valueLabel="24 of 31, 12 temporary" />,
    );

    expect(screen.getByRole('progressbar', { name: 'Hit Points' })).toHaveAttribute(
      'aria-valuetext',
      '24 of 31, 12 temporary',
    );
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(container.querySelector('[data-temporary]')).toHaveAttribute('aria-hidden', 'true');
    await expectNoAxeViolations(container);
  });

  it('draws no temporary points when there are none', () => {
    const { container } = render(<HitPointMeter label="Hit Points" current={0} max={0} valueLabel="0 of 0" />);

    expect(container.querySelector('[data-temporary]')).toBeNull();
  });
});
