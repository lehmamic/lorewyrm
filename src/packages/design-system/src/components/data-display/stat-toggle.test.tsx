import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { StatToggle } from './stat-toggle';

function Example() {
  const [isPressed, setIsPressed] = useState(false);

  return (
    <StatToggle
      label="Lantern lit"
      isPressed={isPressed}
      stateLabel={isPressed ? 'On' : 'Off'}
      onPressedChange={setIsPressed}
    />
  );
}

describe('StatToggle', () => {
  it('switches by click and keyboard, keeps its name and shows its state', async () => {
    const user = userEvent.setup();
    const { container } = render(<Example />);
    const toggle = screen.getByRole('button', { name: 'Lantern lit', pressed: false });

    expect(toggle).toHaveTextContent('Off');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveTextContent('On');
    expect(toggle).toHaveAccessibleName('Lantern lit');
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expectNoAxeViolations(container);
  });

  it('shows only name and state without a way to change it', async () => {
    const { container } = render(<StatToggle label="Lantern lit" isPressed stateLabel="On" />);

    expect(screen.getByText('Lantern lit')).toBeInTheDocument();
    expect(screen.getByText('On')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
