import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { LevelStepper } from './level-stepper';

function Levels() {
  const [level, setLevel] = useState(0);

  return (
    <LevelStepper
      level={level}
      max={2}
      valueLabel={`Level ${level} of 2`}
      lowerLabel="Lower"
      raiseLabel="Raise"
      onLevelChange={setLevel}
    />
  );
}

describe('LevelStepper', () => {
  it('stays between nothing and the highest level and keeps the focus at both ends', async () => {
    const user = userEvent.setup();
    const { container } = render(<Levels />);
    const lower = screen.getByRole('button', { name: 'Lower' });
    const raise = screen.getByRole('button', { name: 'Raise' });

    expect(lower).toHaveAttribute('aria-disabled', 'true');
    await user.click(lower);
    expect(screen.getByText('Level 0 of 2')).toBeInTheDocument();

    await user.click(raise);
    await user.click(raise);
    await user.click(raise);

    expect(screen.getByText('Level 2 of 2')).toBeInTheDocument();
    expect(raise).toHaveAttribute('aria-disabled', 'true');
    expect(raise).toHaveFocus();
    await expectNoAxeViolations(container);
  });
});
