import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderApp } from '../test/render-app';

describe('createAppRoutes', () => {
  it.each([
    ['/', 'Welcome, Mira Stone'],
    ['/campaigns', 'Campaigns'],
    ['/characters', 'My characters'],
    ['/characters/unknown', 'Not found'],
    ['/characters/unknown/workflow', 'Not found'],
    ['/worlds', 'Worldbuilding'],
    ['/campaigns/new', 'New campaign'],
    ['/worlds/new', 'New world'],
    ['/campaigns/unknown', 'Not found'],
    ['/worlds/unknown', 'Not found'],
    ['/settings/appearance', 'Settings'],
    ['/worlds/unknown/wiki', 'Not found'],
    ['/campaigns/unknown/articles', 'Not found'],
    ['/campaigns/unknown/plan', 'Not found'],
  ])('shows the page for %s', async (path, heading) => {
    renderApp({ path });

    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('redirects /settings to the profile section', async () => {
    const { router } = renderApp({ path: '/settings' });

    expect(await screen.findByRole('region', { name: 'Profile' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/profile');
  });

  it('redirects an unknown settings section to the profile section', async () => {
    const { router } = renderApp({ path: '/settings/unknown' });

    expect(await screen.findByRole('region', { name: 'Profile' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/profile');
  });

  it('shows not found for an unknown route', async () => {
    renderApp({ path: '/nowhere' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the dashboard' })).toHaveAttribute('href', '/');
  });

  it('shows app settings sections only when they are passed in', async () => {
    const extension = { id: 'agent', label: 'Agent', element: <p>Agent settings</p> };

    renderApp({ path: '/settings/agent', settingsExtensions: [extension] });
    expect(await screen.findByText('Agent settings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agent' })).toHaveAttribute('aria-current', 'page');
  });

  it('has no agent section without extensions', async () => {
    const { router } = renderApp({ path: '/settings/agent' });

    expect(await screen.findByRole('region', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Agent' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/profile');
  });
});
