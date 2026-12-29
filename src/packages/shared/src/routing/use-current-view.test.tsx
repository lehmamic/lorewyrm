import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { createLinkIndex } from '../links/link-index';
import { LinkIndexContext } from '../links/link-index-context';
import { articleTarget } from '../test/link-fixtures';
import { useCurrentView } from './use-current-view';

function View() {
  return <output>{JSON.stringify(useCurrentView())}</output>;
}

const index = createLinkIndex({
  campaignId: 'c1',
  worldId: null,
  targets: [articleTarget('a1', 'Port Ember')],
  types: { loot: [], statblock: [] },
  locale: 'en',
});

function viewAt(path: string): unknown {
  const paths = ['*', 'campaigns/:campaignId', 'campaigns/:campaignId/sessions/:sessionId?', 'worlds/:worldId'];
  const routes = [...paths, 'campaigns/:campaignId/articles/:articleId'].map((route) => ({
    path: route,
    element: <View />,
  }));
  render(
    <LinkIndexContext value={index}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </LinkIndexContext>,
  );
  return JSON.parse(screen.getByRole('status').textContent);
}

describe('useCurrentView', () => {
  it.each([
    ['/settings/agent', { kind: 'app', campaignId: null, worldId: null, entityId: null, title: null }],
    ['/worlds/w1', { kind: 'world', campaignId: null, worldId: 'w1', entityId: null, title: null }],
    ['/campaigns/c1', { kind: 'campaign', campaignId: 'c1', worldId: null, entityId: null, title: null }],
    ['/campaigns/c1/sessions', { kind: 'campaign', campaignId: 'c1', worldId: null, entityId: null, title: null }],
    ['/campaigns/c1/sessions/s1', { kind: 'session', campaignId: 'c1', worldId: null, entityId: 's1', title: null }],
    [
      '/campaigns/c1/articles/a1',
      { kind: 'article', campaignId: 'c1', worldId: null, entityId: 'a1', title: 'Port Ember' },
    ],
  ])('describes %s', (path, expected) => {
    expect(viewAt(path)).toEqual(expected);
  });
});
