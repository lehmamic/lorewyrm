import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { TooltipProvider } from '../overlays/tooltip';
import { IconButton } from './icon-button';

describe('IconButton', () => {
  it('keeps its name and icon while it is busy', async () => {
    const icon = <svg data-testid="icon" aria-hidden />;
    const { container, rerender } = render(<IconButton label="Refresh" icon={icon} />, { wrapper: TooltipProvider });
    const button = screen.getByRole('button', { name: 'Refresh' });
    expect(button).not.toHaveAttribute('aria-busy');

    rerender(<IconButton label="Refresh" icon={icon} isBusy />);

    expect(screen.getByRole('button', { name: 'Refresh' })).toBe(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toContainElement(screen.getByTestId('icon'));
    await expectNoAxeViolations(container);
  });
});
