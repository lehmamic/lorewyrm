import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import { renderApp } from '../test/render-app';

describe('AppShellLayout', () => {
  it('marks the active area', async () => {
    renderApp({ path: '/campaigns' });

    const areas = await screen.findByRole('navigation', { name: 'Areas' });
    expect(areas).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Campaigns' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('navigates between the areas', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({ path: '/' });

    await user.click(await screen.findByRole('link', { name: 'Worldbuilding' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Worldbuilding' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/worlds');
  });

  it.each([
    ['/campaigns', 'Campaign context', 'No campaign yet'],
    ['/worlds', 'World context', 'No world yet'],
  ])('shows the context bar on %s', async (path, label, empty) => {
    renderApp({ path });

    const region = await screen.findByRole('region', { name: label });
    expect(await within(region).findByText(empty)).toBeInTheDocument();
  });

  it.each(['/', '/settings/profile'])('shows no context bar on %s', async (path) => {
    renderApp({ path });

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: /context/ })).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderApp({ path: '/campaigns' });

    await screen.findByRole('region', { name: 'Campaign context' });
    await expectNoAxeViolations(container);
  });
});
