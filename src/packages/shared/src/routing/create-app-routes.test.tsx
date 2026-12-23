import { screen } from '@testing-library/react';
import { isValidElement } from 'react';
import { matchRoutes, Navigate, type RouteObject } from 'react-router';
import { describe, expect, it } from 'vitest';

import journey from '../../../../../.claude/skills/verify/features/open-every-page.md?raw';
import { renderApp } from '../test/render-app';
import { createAppRoutes } from './create-app-routes';

type PageRoute = { pattern: string; route: RouteObject };

function pageRoutes(routes: RouteObject[], base = ''): PageRoute[] {
  return routes.flatMap((route) => {
    const pattern = route.path ? `${base}/${route.path}` : base;
    if (route.children) {
      return pageRoutes(route.children, pattern);
    }
    const isRedirect = isValidElement(route.element) && route.element.type === Navigate;
    return isRedirect || route.path === '*' ? [] : [{ pattern: pattern || '/', route }];
  });
}

describe('createAppRoutes', () => {
  it.each([
    ['/', 'Welcome, Mira Stone'],
    ['/campaigns', 'Campaigns'],
    ['/characters', 'My characters'],
    ['/characters/unknown', 'Not found'],
    ['/characters/unknown/workflow', 'Not found'],
    ['/worlds', 'Worlds'],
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

  it('has a line in the journey "open-every-page" for every page', () => {
    const routes = createAppRoutes();
    const opened = new Set(
      [...journey.matchAll(/^(?:page|goto) (\S+)$/gm)].map(([, path]) => matchRoutes(routes, path!)?.at(-1)?.route),
    );

    const missing = pageRoutes(routes).filter(({ route }) => !opened.has(route));

    expect(missing.map(({ pattern }) => pattern)).toEqual([]);
  });
});
