import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Button } from '../core/button';
import { Banner } from './banner';

describe('Banner', () => {
  it('is a region named by its title with text and action', () => {
    render(
      <Banner
        title="New app"
        description="Works offline."
        action={<Button>Get it</Button>}
        onDismiss={vi.fn()}
        dismissLabel="Close"
      />,
    );

    const banner = screen.getByRole('region', { name: 'New app' });
    expect(banner).toHaveTextContent('Works offline.');
    expect(within(banner).getByRole('button', { name: 'Get it' })).toBeInTheDocument();
  });

  it('reports the click on the close button', async () => {
    const onDismiss = vi.fn();
    render(<Banner title="New app" onDismiss={onDismiss} dismissLabel="Close" />);

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <Banner
        icon={<svg />}
        title="New app"
        description="Works offline."
        action={<Button>Get it</Button>}
        onDismiss={vi.fn()}
        dismissLabel="Close"
      />,
    );

    await expectNoAxeViolations(container);
  });
});
