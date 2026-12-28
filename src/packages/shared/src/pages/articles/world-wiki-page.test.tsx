import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { articleFixture, createFixtureApi, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const coast = articleFixture({ id: 'coast', name: 'Coast', category: 'GEOGRAPHY', order: 0 });
const town = articleFixture({
  id: 'town',
  name: 'Port Lantern',
  parentId: 'coast',
  summary: 'A harbour town',
  content: '## Harbour\n\nFish and fog.',
  status: 'PUBLISHED',
});
const hills = articleFixture({ id: 'hills', name: 'Hills', category: 'GEOGRAPHY', order: 1 });

describe('WorldWikiPage', () => {
  it('shows the tree and an article in the two-column layout', async () => {
    const { container } = renderApp({
      path: '/worlds/world-1/wiki/town',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], articles: [coast, town, hills] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Port Lantern' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Wiki' })).toBeInTheDocument();
    expect(screen.getByRole('tree', { name: 'Wiki' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Harbour' })).toBeInTheDocument();
    const details = screen.getByRole('complementary', { name: 'Details' });
    expect(details).toHaveTextContent('Published');
    expect(screen.getByRole('link', { name: 'Coast' })).toHaveAttribute('href', '/worlds/world-1/wiki/coast');

    await expectNoAxeViolations(container);
  });

  it('offers no played filter, also for plots of a world', async () => {
    const plot = articleFixture({ id: 'plot', name: 'An old war', category: 'PLOT' });
    renderApp({
      path: '/worlds/world-1/wiki/plot?played=hide',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], articles: [plot] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'An old war' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'An old war' })).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('moves an article among its siblings with Alt+ArrowDown', async () => {
    const onMutation = vi.fn((name: string) =>
      name === 'useReorderArticlesMutation' ? { reorderArticles: { articles: [], errors: null } } : undefined,
    );
    renderApp({
      path: '/worlds/world-1/wiki',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], articles: [coast, town, hills], onMutation }),
    });

    const row = await screen.findByRole('treeitem', { name: 'Coast' });
    row.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');

    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith(
        'useReorderArticlesMutation',
        expect.objectContaining({ parentId: null, orderedIds: ['hills', 'coast'], worldId: 'world-1' }),
      ),
    );
  });

  it('switches to the editor with the same layout', async () => {
    renderApp({
      path: '/worlds/world-1/wiki/town',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], articles: [coast, town] }),
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Port Lantern');
    expect(screen.getByRole('complementary', { name: 'Details' })).toBeInTheDocument();
    expect(screen.getByText('Located in')).toBeInTheDocument();
  });

  it('hides editing for viewers without edit rights', async () => {
    renderApp({
      path: '/worlds/world-1/wiki/town',
      fetchGraphQL: createFixtureApi({
        worlds: [worldFixture({ viewerCanEdit: false })],
        articles: [coast, { ...town, viewerCanEdit: false }],
      }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Port Lantern' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New article' })).not.toBeInTheDocument();
  });

  it('filters the tree by status and keeps the filter after a link to another article', async () => {
    const { router } = renderApp({
      path: '/worlds/world-1/wiki/town?status=published',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], articles: [coast, town, hills] }),
    });

    await screen.findByRole('treeitem', { name: 'Port Lantern' });
    expect(screen.queryByRole('treeitem', { name: 'Hills' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Coast' })).toHaveAttribute(
      'href',
      '/worlds/world-1/wiki/coast?status=published',
    );
    await userEvent.click(screen.getByRole('link', { name: 'Coast' }));
    expect(router.state.location).toMatchObject({
      pathname: '/worlds/world-1/wiki/coast',
      search: '?status=published',
    });
  });
});
