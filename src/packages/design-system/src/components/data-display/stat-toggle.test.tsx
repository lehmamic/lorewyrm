import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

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

  it('keeps a link in its name apart from the toggle, by click and keyboard', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onPressedChange = vi.fn();
    const { container } = render(
      <StatToggle
        label="Lantern lit"
        shownLabel={
          <button type="button" onClick={onOpen}>
            Lantern lit
          </button>
        }
        isPressed={false}
        stateLabel="Off"
        onPressedChange={onPressedChange}
      />,
    );
    const link = screen.getByText('Lantern lit', { selector: 'button' });
    const toggle = screen.getByRole('button', { name: 'Lantern lit', pressed: false });

    expect(toggle).not.toContainElement(link);
    await user.click(link);
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onPressedChange).not.toHaveBeenCalled();

    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');
    await user.click(toggle);
    expect(onPressedChange).toHaveBeenCalledTimes(2);
    expect(onOpen).toHaveBeenCalledTimes(2);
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
