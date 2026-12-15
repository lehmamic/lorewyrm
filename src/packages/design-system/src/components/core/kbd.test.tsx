import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Kbd, KbdGroup } from './kbd';

describe('Kbd', () => {
  it('renders a kbd element that is not translated', () => {
    render(<Kbd>⌘</Kbd>);

    const key = screen.getByText('⌘');
    expect(key.tagName).toBe('KBD');
    expect(key).toHaveAttribute('translate', 'no');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>,
    );

    await expectNoAxeViolations(container);
  });
});
