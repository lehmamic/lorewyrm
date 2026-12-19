import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tone } from '../core/tone';
import { Progress } from './progress';

describe('Progress', () => {
  it('exposes value and label', async () => {
    const { container } = render(<Progress value={40} label="Experience" valueLabel="400 of 1000 XP" />);

    const bar = screen.getByRole('progressbar', { name: 'Experience' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar).toHaveAttribute('aria-valuetext', '400 of 1000 XP');
    await expectNoAxeViolations(container);
  });

  it('clamps values to the range', () => {
    render(<Progress value={150} max={100} label="Hit Points" tone={Tone.Success} />);

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('stays empty without a maximum', () => {
    const logged = vi.spyOn(console, 'error');
    render(<Progress value={0} max={0} label="Hit Points" valueLabel="0 of 0" />);

    const bar = screen.getByRole('progressbar', { name: 'Hit Points' });
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(bar).toHaveAttribute('aria-valuetext', '0 of 0');
    expect(logged).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it('supports an indeterminate state', () => {
    render(<Progress value={null} label="Loading" />);

    expect(screen.getByRole('progressbar')).toHaveAttribute('data-state', 'indeterminate');
  });
});
