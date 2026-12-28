import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  type ArticleFixture,
  articleFixture,
  campaignFixture,
  createFixtureApi,
  transitionFixture,
} from '../../test/api-fixtures';
import { createArticlePlayedMutations } from '../../test/article-played-api';
import { renderApp } from '../../test/render-app';

const town = articleFixture({ id: 'town', name: 'Port Lantern' });
const heist = articleFixture({ id: 'heist', name: 'The heist', category: 'PLOT', isCampaignArticle: true });
const player = { viewerRole: 'PLAYER', viewerCanEdit: false };

const published = (overrides: Partial<ArticleFixture>) =>
  articleFixture({ status: 'PUBLISHED', viewerCanEdit: false, isCampaignArticle: true, ...overrides });

function setUp(path: string, article: ArticleFixture) {
  const articles = [article];
  const calls: { name: string; variables: Record<string, unknown> }[] = [];
  const app = renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture()],
      articles,
      onMutation: (name, variables) => {
        calls.push({ name, variables });
        const field = name === 'useSetArticleStatusMutation' ? 'setArticleStatus' : 'updateArticle';
        articles[0] = { ...articles[0]!, ...(variables.status ? { status: variables.status as string } : {}) };
        return { [field]: { article: articles[0], errors: null } };
      },
    }),
  });

  return { ...app, user: userEvent.setup(), calls };
}

describe('CampaignArticlesPage', () => {
  it('lists campaign articles and offers the world wiki for references', async () => {
    renderApp({
      path: '/campaigns/campaign-1/articles/heist',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], articles: [town, heist] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'The heist' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'The heist' })).toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: 'Port Lantern' })).not.toBeInTheDocument();
  });

  it('says that an unpublished article was not found to players', async () => {
    renderApp({
      path: '/campaigns/campaign-1/articles/heist',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture(player)],
        articles: [],
      }),
    });

    expect(await screen.findByText('This article was not found')).toBeInTheDocument();
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New article' })).not.toBeInTheDocument();
  });

  it('shows players a read-only tree of the published articles', async () => {
    const { container } = renderApp({
      path: '/campaigns/campaign-1/articles/heist',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture(player)],
        articles: [
          published({ id: 'heist', name: 'The heist', category: 'PLOT', content: 'Meet at the harbour.' }),
          published({ id: 'vault', name: 'The vault', category: 'SCENE', parentId: 'heist' }),
        ],
      }),
    });

    expect(await screen.findByText('Meet at the harbour.')).toBeInTheDocument();
    const tree = screen.getByRole('tree', { name: 'Articles' });
    expect(within(tree).getByRole('treeitem', { name: 'The heist' })).toBeInTheDocument();
    expect(within(tree).getByRole('treeitem', { name: 'The vault' })).toBeInTheDocument();
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Articles' })).toHaveAttribute('aria-current', 'page');
    for (const action of ['Edit', 'Delete', 'New article', 'New sub-article', 'Publish', 'New scene']) {
      expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument();
    }
    for (const hidden of ['Status', 'Published', 'Scene graph', 'Not set']) {
      expect(screen.queryByText(hidden)).not.toBeInTheDocument();
    }
    await expectNoAxeViolations(container);
  });

  it('tells players that nothing is published yet', async () => {
    renderApp({
      path: '/campaigns/campaign-1/articles',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture(player)], articles: [] }),
    });

    expect(await screen.findByText('No articles have been published yet')).toBeInTheDocument();
    expect(screen.getByText('Your game master decides which articles show up here.')).toBeInTheDocument();
  });

  it('shows a link to an unpublished article as plain text', async () => {
    const guild = published({ id: 'guild', name: 'Fog Guild', category: 'ORGANISATION' });
    const content = 'Ask [the queen](ref:article:mira) or [the guild](ref:article:guild).';
    renderApp({
      path: '/campaigns/campaign-1/articles/heist',
      fetchGraphQL: createFixtureApi({
        campaigns: [
          campaignFixture({
            ...player,
            linkTargets: [
              {
                __typename: 'LinkTarget',
                kind: 'ARTICLE',
                targetId: guild.id,
                name: guild.name,
                aliases: [],
                category: guild.category,
                isCampaignArticle: true,
              },
            ],
          }),
        ],
        articles: [published({ id: 'heist', name: 'The heist', category: 'PLOT', content }), guild],
      }),
    });

    expect(await screen.findByRole('link', { name: 'the guild' })).toBeInTheDocument();
    expect(screen.getByText(/Ask the queen or/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'the queen' })).not.toBeInTheDocument();
  });
});

describe('the status of an article', () => {
  const path = '/campaigns/campaign-1/articles/heist';

  it('is changed in the menu, without the editor', async () => {
    const { container, user, calls } = setUp(path, heist);
    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toHaveAccessibleDescription('Players do not see this article. Once published, they see all of it.');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Change status: Draft' }));
    const options = await screen.findAllByRole('menuitemradio');
    expect(options.map(({ textContent }) => textContent)).toEqual(['Draft', 'Stub', 'Published', 'Outdated']);
    await user.click(screen.getByRole('menuitemradio', { name: 'Outdated' }));

    expect(await screen.findByRole('button', { name: 'Change status: Outdated' })).toBeInTheDocument();
    expect(calls).toEqual([{ name: 'useSetArticleStatusMutation', variables: { id: 'heist', status: 'OUTDATED' } }]);
  });

  it('is published and hidden again with the command bar', async () => {
    const { user, calls } = setUp(path, heist);
    await screen.findByRole('button', { name: 'Publish' });
    const runCommand = async (name: RegExp) => {
      await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
      const bar = await screen.findByRole('dialog', { name: 'Command bar' });
      await user.click(await within(bar).findByRole('option', { name }));
    };

    await runCommand(/Publish article/);
    expect(await screen.findByRole('button', { name: 'Change status: Published' })).toBeInTheDocument();
    await runCommand(/Hide article from players/);

    expect(await screen.findByRole('button', { name: 'Publish' })).toBeInTheDocument();
    expect(calls.map(({ variables }) => variables.status)).toEqual(['PUBLISHED', 'DRAFT']);
  });

  it('is not part of a save', async () => {
    const { user, calls } = setUp(path, { ...heist, status: 'PUBLISHED' });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const form = await screen.findByRole('form', { name: 'Edit article' });
    expect(within(form).queryByText('Status')).not.toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).not.toHaveProperty('status');
  });

  it.each(['CANON', 'ARCHIVED'])('is neutral when the app does not know it: %s', async (status) => {
    setUp(path, { ...heist, status });

    expect(await screen.findByRole('button', { name: 'Change status: Unknown status' })).toBeInTheDocument();
    expect(screen.queryByText(status)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
  });

  it('keeps an open editor with its input in a refresh', async () => {
    const articles = [{ ...heist }];
    const { fetchGraphQL } = renderApp({
      path,
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], articles }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const name = await screen.findByRole('textbox', { name: /^Name/ });
    await user.clear(name);
    await user.type(name, 'My draft');
    articles[0].name = 'Changed by someone else';
    vi.mocked(fetchGraphQL).mockClear();

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByRole('treeitem', { name: 'Changed by someone else' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Name/ })).toBe(name);
    expect(name).toHaveValue('My draft');
  });

  it('does not overwrite transitions that someone else added while the editor was open', async () => {
    const camp = articleFixture({ id: 'camp', name: 'The camp', category: 'SCENE', isCampaignArticle: true });
    const road = articleFixture({ id: 'road', name: 'The road', category: 'SCENE', isCampaignArticle: true });
    const articles = [road, camp];
    const onMutation = vi.fn(() => ({ updateArticle: { article: road, errors: null } }));
    renderApp({
      path: '/campaigns/campaign-1/articles/road',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], articles, onMutation }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const name = await screen.findByRole('textbox', { name: /^Name/ });
    articles[0] = { ...road, name: 'The long road', transitions: [transitionFixture(camp)] };
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('treeitem', { name: 'The long road' })).toBeInTheDocument();

    await user.type(name, '!');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith(
        'useUpdateArticleMutation',
        expect.objectContaining({ name: 'The road!', transitions: null }),
      ),
    );
  });
});

describe('the played mark on an article', () => {
  const scene = articleFixture({ id: 'road', name: 'Road', category: 'SCENE', isCampaignArticle: true });

  it('is set and taken back with the command bar', async () => {
    const articles = [scene];
    const api = createArticlePlayedMutations(articles);
    renderApp({
      path: '/campaigns/campaign-1/articles/road',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], articles, onMutation: api.onMutation }),
    });
    const user = userEvent.setup();
    await screen.findByRole('switch', { name: 'Played' });
    const runCommand = async (name: RegExp) => {
      await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
      const bar = await screen.findByRole('dialog', { name: 'Command bar' });
      await user.type(within(bar).getByRole('combobox'), 'played');
      await user.click(await within(bar).findByRole('option', { name }));
    };

    await runCommand(/Mark as played/);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Played' })).toBeChecked());
    await runCommand(/Mark as not played/);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Played' })).not.toBeChecked());

    expect(api.calls.map(({ isPlayed }) => isPlayed)).toEqual([true, false]);
  });

  it('is not there for players, also with the filter in the address', async () => {
    const released = published({ id: 'road', name: 'Road', category: 'SCENE' });
    renderApp({
      path: '/campaigns/campaign-1/articles/road?played=hide',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture(player)], articles: [released] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Road' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Road' })).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByText('Played')).not.toBeInTheDocument();
  });
});
