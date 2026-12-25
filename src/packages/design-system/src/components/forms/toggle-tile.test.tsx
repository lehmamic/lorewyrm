import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Moon } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ToggleTile } from './toggle-tile';

function Tile() {
  const [isPressed, setIsPressed] = useState(false);

  return (
    <ToggleTile
      icon={<Moon aria-hidden />}
      isPressed={isPressed}
      onPressedChange={setIsPressed}
      footer={<button type="button">More</button>}
    >
      Drowsy
    </ToggleTile>
  );
}

describe('ToggleTile', () => {
  it('says whether it is on and keeps its footer beside the toggle', async () => {
    const user = userEvent.setup();
    const { container } = render(<Tile />);
    const toggle = screen.getByRole('button', { name: 'Drowsy' });

    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(toggle).not.toContainElement(screen.getByRole('button', { name: 'More' }));
    await expectNoAxeViolations(container);
  });
});
