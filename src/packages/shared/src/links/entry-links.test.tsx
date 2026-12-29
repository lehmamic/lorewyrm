import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations, typeInMarkdownEditor } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import {
  type ArticleFixture,
  articleFixture,
  type CampaignFixture,
  campaignFixture,
  characterFixture,
  createFixtureApi,
  statblockFixture,
  worldFixture,
} from '../test/api-fixtures';
import { compendiumQueries, emberDart, type EntryFixture, rulePluginFixture } from '../test/compendium-fixtures';
import { findDetails, queryDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { scopeOf, surfaceOf, testSurface, testTheme } from '../test/themed-plugin';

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
const emberTarget = {
  __typename: 'CompendiumLinkTarget',
  entryId: emberDart.id,
  replacedIds: [] as string[],
  type: 'spell',
  name: 'Ember Dart',
  texts: [] as { language: string; name: string; wordForms: string[]; listForms: string[] }[],
};

function setUp(
  pitch: string,
  {
    path = '/campaigns/campaign-1',
    compendiumLinkTargets = [emberTarget],
    worldArticles = [port],
    entry = emberDart as EntryFixture,
    locale = Locale.English as Locale,
    onSaveBasics = (_campaign: CampaignFixture) => {},
  } = {},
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
  const failing = new Set<string>();
  const answer = compendiumQueries([entry]);
  const fetchGraphQL = createFixtureApi({
    campaigns: [campaign],
    worlds: [worldFixture({ linkTargets: worldArticles.map(targetOf) })],
    articles: [vex, ...worldArticles],
    onQuery: (name, variables) => {
      if (failing.has(name)) {
        throw new Error('offline');
      }
      return answer(name, variables);
    },
    onMutation: (name) => {
      if (name === 'useUpdateCampaignBasicsMutation') {
        onSaveBasics(campaign);
      }
      return { updateCampaignBasics: { campaign: { ...campaign }, errors: null } };
    },
  });
  const user = userEvent.setup();
  const app = renderApp({ path, fetchGraphQL, locale });
  const visit = async (target: string) => act(() => app.router.navigate(target));
  const countOf = (name: string) =>
    fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes(`query ${name}`)).length;

  return { ...app, user, campaign, countOf, failing, visit };
}

const everything = 'The Captain, Port Lantern, Brakka, a Harbour Guard and Ember Dart.';

describe('links between entries', () => {
  it('links names and aliases of every kind to their pages', async () => {
    setUp(everything);

    const hrefs = [
      ['The Captain', '/campaigns/campaign-1/npcs/vex'],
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

  it('links a name in another language, keeps it as written and shows the entry in the language of the reader', async () => {
    const { user } = setUp('Zara casts Ember Dart.', {
      locale: Locale.German,
      compendiumLinkTargets: [
        {
          ...emberTarget,
          name: 'Glutpfeil',
          texts: [
            { language: 'de', name: 'Glutpfeil', wordForms: [], listForms: [] },
            { language: 'en', name: 'Ember Dart', wordForms: [], listForms: [] },
          ],
        },
      ],
    });
    const link = await screen.findByRole('link', { name: 'Ember Dart' });
    expect(link.closest('p')).toHaveTextContent('Zara casts Ember Dart.');

    await user.hover(link);

    const card = (await screen.findByText('Glutpfeil')).closest<HTMLElement>('[data-radix-popper-content-wrapper]')!;
    expect(card).toBeInTheDocument();
  });

  it.each([
    ['de', 'x:spell:german'],
    ['en', 'x:spell:english'],
  ])('leads a name of two languages to the entry in the language %s of the article', async (language, entryId) => {
    const target = (id: string, de: string, en: string) => ({
      ...emberTarget,
      entryId: id,
      name: en,
      texts: [
        { language: 'de', name: de, wordForms: [], listForms: [] },
        { language: 'en', name: en, wordForms: [], listForms: [] },
      ],
    });
    const log = articleFixture({
      id: 'log',
      name: 'Fog log',
      category: 'BUILDING',
      isCampaignArticle: true,
      content: 'Nebula',
      language,
      languages: [language],
    });
    setUp('', {
      path: '/campaigns/campaign-1/articles/log',
      worldArticles: [log],
      compendiumLinkTargets: [target('x:spell:english', 'Dunst', 'Nebula'), target('x:spell:german', 'Nebula', 'Haze')],
    });

    expect(await screen.findByRole('link', { name: 'Nebula' })).toHaveAttribute(
      'href',
      `/campaigns/campaign-1/compendium/entries/${encodeURIComponent(entryId)}`,
    );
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

  describe('with a rule system with a theme', () => {
    const themedEntry = { ...emberDart, theme: JSON.stringify(testTheme) };
    const cardOf = (shown: HTMLElement) => within(shown.closest<HTMLElement>('[data-radix-popper-content-wrapper]')!);

    it('shows name, kind and text of a compendium entry in the theme', async () => {
      const { user } = setUp(everything, { entry: themedEntry });

      await user.hover(await screen.findByRole('link', { name: 'Ember Dart' }));

      const text = await screen.findByText('You hurl a mote of fire.');
      expect(scopeOf(text)).not.toBeNull();
      expect(surfaceOf(text)).toBe(testSurface.dark);
      expect(scopeOf(cardOf(text).getByText('Ember Dart'))).toBe(scopeOf(text));
      expect(scopeOf(cardOf(text).getByText('Spell'))).toBe(scopeOf(text));
      await expectNoAxeViolations(document.body);
    });

    it.each([
      ['a locked entry', { ...themedEntry, restricted: true }, 'This entry is not available.'],
      ['an entry without a theme', emberDart, 'You hurl a mote of fire.'],
    ])('shows %s neutral', async (_, entry, text) => {
      const { user } = setUp(everything, { entry });

      await user.hover(await screen.findByRole('link', { name: 'Ember Dart' }));

      const shown = await screen.findByText(text);
      expect(cardOf(shown).getByText('Ember Dart')).toBeInTheDocument();
      expect(scopeOf(shown)).toBeNull();
    });

    it('keeps the name of an entry that could not be loaded', async () => {
      const { user, failing } = setUp(everything, { entry: themedEntry });
      const link = await screen.findByRole('link', { name: 'Ember Dart' });
      failing.add('entrySummaryCompendiumQuery');

      await user.hover(link);

      const shown = await screen.findByText('This could not be loaded');
      expect(cardOf(shown).getByText('Ember Dart')).toBeInTheDocument();
      expect(scopeOf(shown)).toBeNull();
    });
  });

  it.each([
    ['The Captain', 'Vexia Thorn', '/campaigns/campaign-1/npcs/vex'],
    ['Port Lantern', 'Port Lantern', '/worlds/world-1/wiki/port'],
    ['Brakka', 'Brakka', '/campaigns/campaign-1/characters/brakka'],
    ['Harbour Guard', 'Harbour Guard', '/campaigns/campaign-1/statblocks/guard'],
  ])('opens %s in the side panel', async (link, title, href) => {
    const { user, router } = setUp(everything);

    await user.click(await screen.findByRole('link', { name: link }));

    const panel = await findDetails(title);
    expect(within(panel).getByRole('link', { name: 'Open' })).toHaveAttribute('href', href);
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1');
    await expectNoAxeViolations(panel);
  });

  it('opens a link of the panel in the panel and never links the entry to itself', async () => {
    const { user } = setUp('Meet The Captain.');
    await user.click(await screen.findByRole('link', { name: 'The Captain' }));
    const panel = within(await findDetails('Vexia Thorn'));
    expect(panel.queryByRole('link', { name: 'Vexia' })).not.toBeInTheDocument();

    await user.click(panel.getByRole('link', { name: 'Ember Dart' }));

    expect(await findDetails('Ember Dart')).toBeInTheDocument();
  });

  it('leaves a modified click to the browser', async () => {
    const { user } = setUp(everything);
    const link = await screen.findByRole('link', { name: 'Port Lantern' });
    link.addEventListener('click', (event) => event.preventDefault());

    await user.keyboard('{Control>}');
    await user.click(link);
    await user.keyboard('{/Control}');

    expect(queryDetails()).not.toBeInTheDocument();
  });

  it('closes the panel with "Open", also when its page is already open', async () => {
    const tower = articleFixture({ id: 'tower', name: 'Fog Tower', content: 'Seen from Port Lantern.' });
    const harbour = { ...port, content: 'Below Fog Tower.' };
    const path = '/worlds/world-1/wiki/tower';
    const { user, router } = setUp('', { path, worldArticles: [harbour, tower] });
    await user.click(await screen.findByRole('link', { name: 'Port Lantern' }));
    const first = within(await findDetails('Port Lantern'));
    await user.click(await first.findByRole('link', { name: 'Fog Tower' }));
    const open = within(await findDetails('Fog Tower')).getByRole('link', { name: 'Open' });
    const preventNavigation = (event: Event) => event.preventDefault();
    open.addEventListener('click', preventNavigation);

    await user.keyboard('{Control>}');
    await user.click(open);
    await user.keyboard('{/Control}');
    expect(await findDetails('Fog Tower')).toBeInTheDocument();
    open.removeEventListener('click', preventNavigation);

    await user.click(open);

    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(path);
  });

  it('links a world text only to world articles, also in the panel of a campaign', async () => {
    const tower = articleFixture({ id: 'tower', name: 'Fog Tower', content: 'Seen by The Captain from Port Lantern.' });
    const { user } = setUp('Look at Fog Tower.', { worldArticles: [port, tower] });
    await user.click(await screen.findByRole('link', { name: 'Fog Tower' }));

    const panel = within(await findDetails('Fog Tower'));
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

  it('keeps the links when a later request fails', async () => {
    const { failing, visit, countOf } = setUp(everything, { path: '/campaigns/campaign-1/articles' });
    const loads = () => countOf('linkIndexProviderCompendiumQuery');
    await waitFor(() => expect(loads()).toBe(1));
    await visit('/campaigns/campaign-1');
    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(loads()).toBe(1);

    failing.add('linkIndexProviderCampaignQuery');
    await visit('/campaigns/campaign-1/articles');
    await visit('/campaigns/campaign-1');
    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Port Lantern' })).toBeInTheDocument();
    expect(loads()).toBe(1);
  });

  it('brings the links to the compendium back after a failed request', async () => {
    const { failing, visit, countOf } = setUp(everything, { path: '/campaigns/campaign-1/settings' });
    failing.add('linkIndexProviderCompendiumQuery');
    const loads = () => countOf('linkIndexProviderCompendiumQuery');
    await waitFor(() => expect(loads()).toBe(1));
    await visit('/campaigns/campaign-1');
    await waitFor(() => expect(loads()).toBe(2));
    expect(await screen.findByRole('link', { name: 'Port Lantern' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ember Dart' })).not.toBeInTheDocument();

    failing.clear();
    await visit('/campaigns/campaign-1/settings');
    await waitFor(() => expect(loads()).toBe(3));
    await visit('/campaigns/campaign-1');

    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(loads()).toBe(3);
  });

  it('drops the names of the old rule system when the campaign changes it', async () => {
    const { user, visit, countOf } = setUp(everything, {
      path: '/campaigns/campaign-1/settings',
      onSaveBasics: (campaign) =>
        Object.assign(campaign, {
          ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
          compendiumLinkTargets: [{ ...emberTarget, entryId: 'mausritter:spell:harbour', name: 'Harbour Guard' }],
        }),
    });
    const loads = () => countOf('linkIndexProviderCompendiumQuery');
    await waitFor(() => expect(loads()).toBe(1));

    await user.click(await screen.findByRole('button', { name: 'Save basics' }));
    await waitFor(() => expect(loads()).toBe(2));
    await visit('/campaigns/campaign-1');

    expect(await screen.findByRole('link', { name: 'Port Lantern' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ember Dart' })).not.toBeInTheDocument();
  });

  it('keeps the compendium when the basics are saved without another rule system', async () => {
    const { user, countOf } = setUp(everything, { path: '/campaigns/campaign-1/settings' });
    await waitFor(() => expect(countOf('linkIndexProviderCompendiumQuery')).toBe(1));
    const before = countOf('linkIndexProviderCampaignQuery');

    await user.click(await screen.findByRole('button', { name: 'Save basics' }));

    await waitFor(() => expect(countOf('linkIndexProviderCampaignQuery')).toBeGreaterThan(before));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(countOf('linkIndexProviderCompendiumQuery')).toBe(1);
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
    expect(screen.getByRole('link', { name: 'Vexia Thorn' })).toHaveAttribute('href', '/campaigns/campaign-1/npcs/vex');
  });
});
