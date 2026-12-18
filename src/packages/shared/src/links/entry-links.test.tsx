import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations, typeInMarkdownEditor } from '@dm-tool/design-system/testing';

import {
  type ArticleFixture,
  articleFixture,
  campaignFixture,
  characterFixture,
  createFixtureApi,
  statblockFixture,
  worldFixture,
} from '../test/api-fixtures';
import { compendiumQueries, emberDart, rulePluginFixture } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';

const port = articleFixture({ id: 'port', name: 'Port Lantern', summary: 'A harbour in the fog.', content: 'Fish.' });
const vex = articleFixture({
  id: 'vex',
  name: 'Vexia Thorn',
  aliases: ['The Captain'],
  category: 'PERSON',
  isCampaignArticle: true,
  content: 'Vexia lives in Port Lantern and casts Ember Dart.',
});
const brakka = characterFixture({ id: 'brakka', name: 'Brakka', status: 'ACTIVE' });
const guard = statblockFixture({ id: 'guard', name: 'Harbour Guard' });

const targetOf = (article: ArticleFixture) => ({
  __typename: 'LinkTarget',
  kind: 'ARTICLE',
  targetId: article.id,
  name: article.name,
  aliases: article.aliases,
  category: article.category,
  isCampaignArticle: article.isCampaignArticle,
});
const otherTarget = (kind: string, targetId: string, name: string) => ({
  __typename: 'LinkTarget',
  kind,
  targetId,
  name,
  aliases: [],
  category: null,
  isCampaignArticle: false,
});
const emberTarget = { __typename: 'CompendiumLinkTarget', entryId: emberDart.id, type: 'spell', name: 'Ember Dart' };

function setUp(
  pitch: string,
  { path = '/campaigns/campaign-1', compendiumLinkTargets = [emberTarget], worldArticles = [port] } = {},
) {
  const campaign = campaignFixture({
    pitch,
    rulePlugin: rulePluginFixture,
    linkTargets: [
      ...[vex, ...worldArticles].map(targetOf),
      otherTarget('CHARACTER', 'brakka', 'Brakka'),
      otherTarget('STATBLOCK', 'guard', 'Harbour Guard'),
    ],
    compendiumLinkTargets,
    characters: [brakka],
    statblocks: [guard],
  });
  const fetchGraphQL = createFixtureApi({
    campaigns: [campaign],
    worlds: [worldFixture({ linkTargets: worldArticles.map(targetOf) })],
    articles: [vex, ...worldArticles],
    onQuery: compendiumQueries([emberDart]),
  });
  const user = userEvent.setup();
  const app = renderApp({ path, fetchGraphQL });
  const countOf = (name: string) =>
    fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes(`query ${name}`)).length;

  return { ...app, user, campaign, countOf };
}

const everything = 'The Captain, Port Lantern, Brakka, a Harbour Guard and Ember Dart.';

describe('links between entries', () => {
  it('links names and aliases of every kind to their pages', async () => {
    setUp(everything);

    const hrefs = [
      ['The Captain', '/campaigns/campaign-1/articles/vex'],
      ['Port Lantern', '/worlds/world-1/wiki/port'],
      ['Brakka', '/campaigns/campaign-1/characters/brakka'],
      ['Harbour Guard', '/campaigns/campaign-1/statblocks/guard'],
      ['Ember Dart', '/campaigns/campaign-1/compendium/entries/dnd-2024%3Aspell%3Aember-dart'],
    ] as const;
    for (const [name, href] of hrefs) {
      const link = await screen.findByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      expect(link).toHaveAttribute('data-quiet', 'true');
    }
  });

  it('shows a reference that is not in the index as plain text', async () => {
    setUp('See [the toad](ref:compendium:dnd-2024%3Amonster%3Adeep-toad) and [her](ref:article:vex).');

    expect(await screen.findByRole('link', { name: 'her' })).not.toHaveAttribute('data-quiet');
    expect(screen.getByText(/See the toad and/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'the toad' })).not.toBeInTheDocument();
  });

  it('loads the short version only when the link gets the keyboard focus', async () => {
    const { countOf } = setUp(everything);
    const link = await screen.findByRole('link', { name: 'Port Lantern' });
    expect(countOf('entrySummaryArticleQuery')).toBe(0);

    act(() => link.focus());

    expect(await screen.findByText('A harbour in the fog.')).toBeInTheDocument();
    expect(countOf('entrySummaryArticleQuery')).toBe(1);
    await expectNoAxeViolations(document.body);

    act(() => link.blur());
    await waitFor(() => expect(screen.queryByText('A harbour in the fog.')).not.toBeInTheDocument());
  });

  it.each([
    ['The Captain', 'Vexia lives in Port Lantern and casts Ember Dart.'],
    ['Brakka', 'Active'],
    ['Harbour Guard', 'CR 1/2 · 100 XP'],
    ['Ember Dart', 'You hurl a mote of fire.'],
  ])('shows the short version of %s on hover, without links in it', async (name, text) => {
    const { user } = setUp(everything);

    await user.hover(await screen.findByRole('link', { name }));

    const shown = await screen.findByText(text);
    const card = shown.closest<HTMLElement>('[data-radix-popper-content-wrapper]')!;
    expect(within(card).queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([
    ['The Captain', 'Vexia Thorn', '/campaigns/campaign-1/articles/vex'],
    ['Port Lantern', 'Port Lantern', '/worlds/world-1/wiki/port'],
    ['Brakka', 'Brakka', '/campaigns/campaign-1/characters/brakka'],
    ['Harbour Guard', 'Harbour Guard', '/campaigns/campaign-1/statblocks/guard'],
  ])('opens %s in the side panel', async (link, title, href) => {
    const { user, router } = setUp(everything);

    await user.click(await screen.findByRole('link', { name: link }));

    const panel = await screen.findByRole('dialog', { name: title });
    expect(within(panel).getByRole('link', { name: 'Open' })).toHaveAttribute('href', href);
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1');
    await expectNoAxeViolations(panel);
  });

  it('opens a link of the panel in the panel and never links the entry to itself', async () => {
    const { user } = setUp('Meet The Captain.');
    await user.click(await screen.findByRole('link', { name: 'The Captain' }));
    const panel = within(await screen.findByRole('dialog', { name: 'Vexia Thorn' }));
    expect(panel.queryByRole('link', { name: 'Vexia' })).not.toBeInTheDocument();

    await user.click(panel.getByRole('link', { name: 'Ember Dart' }));

    expect(await screen.findByRole('dialog', { name: 'Ember Dart' })).toBeInTheDocument();
  });

  it('leaves a modified click to the browser', async () => {
    const { user } = setUp(everything);
    const link = await screen.findByRole('link', { name: 'Port Lantern' });
    link.addEventListener('click', (event) => event.preventDefault());

    await user.keyboard('{Control>}');
    await user.click(link);
    await user.keyboard('{/Control}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('links a world text only to world articles, also in the panel of a campaign', async () => {
    const tower = articleFixture({ id: 'tower', name: 'Fog Tower', content: 'Seen by The Captain from Port Lantern.' });
    const { user } = setUp('Look at Fog Tower.', { worldArticles: [port, tower] });
    await user.click(await screen.findByRole('link', { name: 'Fog Tower' }));

    const panel = within(await screen.findByRole('dialog', { name: 'Fog Tower' }));
    expect(await panel.findByRole('link', { name: 'Port Lantern' })).toBeInTheDocument();
    expect(panel.queryByRole('link', { name: 'The Captain' })).not.toBeInTheDocument();
  });

  it('links on world pages without a campaign', async () => {
    const tower = articleFixture({ id: 'tower', name: 'Fog Tower', content: 'Seen from Port Lantern.' });
    setUp('', { path: '/worlds/world-1/wiki/tower', worldArticles: [port, tower] });

    expect(await screen.findByRole('link', { name: 'Port Lantern' })).toHaveAttribute(
      'href',
      '/worlds/world-1/wiki/port',
    );
  });

  it('shows entries of a book after it was unlocked and none after it was locked', async () => {
    const compendiumLinkTargets: (typeof emberTarget)[] = [];
    const book = {
      __typename: 'CampaignBook',
      id: 'campaign-1:book',
      bookId: 'book',
      name: 'Tome of Tides',
      isOpen: false,
      unlockedByViewer: false,
      viewerCanUnlock: true,
    };
    const campaign = campaignFixture({
      pitch: 'Cast Ember Dart.',
      rulePlugin: rulePluginFixture,
      compendiumLinkTargets,
      books: [book],
    });
    const toggle = (isOpen: boolean) => {
      Object.assign(book, { isOpen, unlockedByViewer: isOpen });
      compendiumLinkTargets.splice(0, 1, ...(isOpen ? [emberTarget] : []));
      return { campaign: { __typename: 'Campaign', id: campaign.id, books: [{ ...book }] }, errors: null };
    };
    const user = userEvent.setup();
    const { router } = renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaign],
        onMutation: (name) =>
          name.includes('Unlock') ? { unlockCampaignBook: toggle(true) } : { lockCampaignBook: toggle(false) },
      }),
    });
    const visit = async (path: string) => act(() => router.navigate(path));

    await user.click(await screen.findByRole('switch', { name: /Tome of Tides/ }));
    await visit('/campaigns/campaign-1');
    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();

    await visit('/campaigns/campaign-1/settings');
    await user.click(await screen.findByRole('switch', { name: /Tome of Tides/ }));
    await visit('/campaigns/campaign-1');
    await screen.findByText('Cast Ember Dart.');
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ember Dart' })).not.toBeInTheDocument());
  });

  it('completes a reference in the editor and shows it in the preview', async () => {
    const { user, countOf } = setUp('', { path: '/campaigns/campaign-1/settings' });
    const editor = await screen.findByRole('textbox', { name: 'Pitch' });
    await waitFor(() => expect(countOf('linkIndexProviderCompendiumQuery')).toBe(1));
    act(() => editor.focus());
    typeInMarkdownEditor(editor, 'Meet @capt');

    expect(await screen.findByRole('option', { name: /Vexia Thorn.*NPC/ })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 100));
    await user.keyboard('{Enter}');
    expect(editor).toHaveTextContent('Meet [Vexia Thorn](ref:article:vex)');

    await user.click(screen.getAllByRole('radio', { name: 'Preview' })[0]!);
    expect(screen.getByRole('link', { name: 'Vexia Thorn' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/articles/vex',
    );
  });
});
