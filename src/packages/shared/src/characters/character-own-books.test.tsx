import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import {
  campaignFixture,
  characterCampaignFixture,
  characterFixture,
  createFixtureApi,
  statblockFixture,
} from '../test/api-fixtures';
import { emberDart, entryFixture, relationFixture } from '../test/compendium-fixtures';
import { findDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const panelPath = '/campaigns/campaign-1?tool=details&entry=character%3Acharacter-1';
const otherInPanelPath = `${path}?tool=details&entry=character%3Acharacter-2`;
const emberTarget = {
  __typename: 'CompendiumLinkTarget',
  entryId: emberDart.id,
  replacedIds: [],
  type: 'spell',
  name: 'Ember Dart',
};
const guard = statblockFixture({ id: 'guard', name: 'Harbour Guard' });
const guardTarget = {
  __typename: 'LinkTarget',
  kind: 'STATBLOCK',
  targetId: guard.id,
  name: guard.name,
  aliases: [],
  category: null,
  isCampaignArticle: false,
};
const charm = 'reed-ferry:keepsake:otter-charm';
const otterCharm = entryFixture({
  id: charm,
  type: 'keepsake',
  name: 'Otter charm',
  description: `Hums near [Ember Dart](entry:${emberDart.id}).`,
  relations: [
    relationFixture('song.charms', 'Songs', [], {
      facet: null,
      totalCount: 14,
      list: { type: 'song', facet: 'charms', value: charm },
    }),
  ],
});
const plain = testBundle('reed-ferry');
const sheet = plain.pack.sheet!;
const tale = { id: 'tale', widget: 'markdown' as const, bind: 'data.details.backstory', label: { en: 'Tale' } };
const reedFerry = {
  ...plain,
  pack: {
    ...plain.pack,
    sheet: { ...sheet, sections: [{ ...sheet.sections[0]!, fields: [tale] }, ...sheet.sections.slice(1)] },
  },
};
const hero: CharacterDraft = {
  systemId: 'reed-ferry',
  level: 1,
  values: { reach: 1 },
  choices: {},
  entries: [{ id: 'reed-ferry:crew:pole' }, { id: charm }],
  data: {
    details: { backstory: `Knows [Ember Dart](entry:${emberDart.id}) and [the guard](ref:statblock:${guard.id}).` },
  },
};

function setUp(viewerIsOwner: boolean, at = path, otherCampaign: string | null = 'campaign-1') {
  const rulePlugin = rulePluginFixture(reedFerry);
  const heroOf = (id: string, name: string, viewerIsOwner: boolean, campaignId: string | null) =>
    characterFixture({
      id,
      name,
      status: 'ACTIVE',
      viewerIsOwner,
      currentCampaign: campaignId === null ? null : characterCampaignFixture({ campaignId }),
      state: JSON.stringify(hero),
      draft: null,
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: reedFerry.manifest.version,
        stats: JSON.stringify({ values: { reach: 1 } }),
        rolls: '[]',
      },
      rulePlugin,
    });
  const characters = [
    heroOf('character-1', 'Aria', viewerIsOwner, 'campaign-1'),
    heroOf('character-2', 'Bram', !viewerIsOwner, otherCampaign),
  ];
  const app = renderApp({
    path: at,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
          rulePlugin,
          characters,
          compendiumLinkTargets: [emberTarget],
          linkTargets: [guardTarget],
          statblocks: [guard],
        }),
        campaignFixture({ id: 'campaign-2', name: 'The Second Tide' }),
      ],
      compendium: [emberDart, otterCharm],
    }),
  });
  const askedWith = (query: string, variable: string) =>
    vi
      .mocked(app.fetchGraphQL)
      .mock.calls.filter(([request]) => request.query.includes(`query ${query}(`))
      .map(([request]) => request.variables[variable]);
  const askedForBooks = (query: string) => {
    const onlyAssigned = askedWith(query, 'onlyAssigned');
    return askedWith(query, 'includeOwnBooks').map((includeOwnBooks, index) => ({
      includeOwnBooks,
      onlyAssigned: onlyAssigned[index],
    }));
  };

  return { ...app, user: userEvent.setup(), askedWith, askedForBooks };
}

const booksOf = (isOwn: boolean) => ({ includeOwnBooks: isOwn, onlyAssigned: !isOwn });
const booksOfTheReader = { includeOwnBooks: false, onlyAssigned: false };

describe.each([
  { whose: 'the character of someone else', viewerIsOwner: false },
  { whose: 'an own character', viewerIsOwner: true },
])('Entries opened from the sheet of $whose', ({ viewerIsOwner }) => {
  it(`asks for the names to link with includeOwnBooks ${viewerIsOwner}`, async () => {
    const { askedForBooks } = setUp(viewerIsOwner);

    await screen.findByRole('link', { name: 'Ember Dart' });

    expect(askedForBooks('characterLinkIndexQuery')).toEqual([booksOf(viewerIsOwner)]);
  });

  it(`asks for the details with includeOwnBooks ${viewerIsOwner}`, async () => {
    const { user, askedForBooks } = setUp(viewerIsOwner);

    const button = await screen.findByRole('button', { name: 'Otter charm' });
    // Why: the details suspend, and React drops the retry when the click is not in an awaited act.
    await act(() => user.click(button));
    await findDetails('Otter charm');

    expect(askedForBooks('compendiumPeekQuery')).toEqual([booksOf(viewerIsOwner)]);
  });

  it(`${viewerIsOwner ? 'only counts' : 'links'} a long relationship, as the list has the books of the campaign`, async () => {
    const { user } = setUp(viewerIsOwner);

    const button = await screen.findByRole('button', { name: 'Otter charm' });
    await act(() => user.click(button));
    const details = within(await findDetails('Otter charm'));

    expect(details.queryAllByText('14 entries')).toHaveLength(viewerIsOwner ? 1 : 0);
    expect(details.queryAllByRole('link', { name: 'Show all 14: Songs' })).toHaveLength(viewerIsOwner ? 0 : 1);
  });

  it.each([
    { where: 'on the page', at: path },
    { where: 'in the side panel', at: panelPath },
  ])(`asks on hover $where with includeOwnBooks ${viewerIsOwner}`, async ({ at }) => {
    const { user, askedForBooks } = setUp(viewerIsOwner, at);

    await user.hover(await screen.findByRole('link', { name: 'Ember Dart' }));

    await waitFor(() => expect(askedForBooks('entrySummaryCompendiumQuery')).toEqual([booksOf(viewerIsOwner)]));
  });
});

describe.each([
  { panel: 'an own character', page: 'the character of someone else', pageIsOwn: false },
  { panel: 'the character of someone else', page: 'an own character', pageIsOwn: true },
])('Entries opened from $panel in the side panel over the page of $page', ({ pageIsOwn }) => {
  const panelIsOwn = !pageIsOwn;

  async function openFromPanel() {
    const app = setUp(pageIsOwn, otherInPanelPath);
    const click = (element: HTMLElement) => act(() => app.user.click(element));
    const panel = await findDetails('Bram');
    await click(await within(panel).findByRole('button', { name: 'Otter charm' }));
    await findDetails('Otter charm');

    return { ...app, click, panel };
  }

  it(`asks with includeOwnBooks ${panelIsOwn}, also for an entry linked in the entry`, async () => {
    const { askedForBooks, click, panel } = await openFromPanel();

    await click(await within(panel).findByRole('link', { name: 'Ember Dart' }));
    await findDetails('Ember Dart');

    expect(askedForBooks('compendiumPeekQuery')).toEqual([booksOf(panelIsOwn), booksOf(panelIsOwn)]);
  });

  it(`asks with includeOwnBooks ${pageIsOwn} once the same entry is opened from the page`, async () => {
    const { askedForBooks, click, panel } = await openFromPanel();

    const buttons = await screen.findAllByRole('button', { name: 'Otter charm' });
    await click(buttons.find((button) => !panel.contains(button))!);

    await waitFor(() =>
      expect(askedForBooks('compendiumPeekQuery')).toEqual([booksOf(panelIsOwn), booksOf(pageIsOwn)]),
    );
  });

  it(`keeps includeOwnBooks ${panelIsOwn} on Back and Forward`, async () => {
    const { askedForBooks, click, panel } = await openFromPanel();

    await click(within(panel).getByRole('button', { name: 'Back' }));
    await findDetails('Bram');
    await click(within(panel).getByRole('button', { name: 'Forward' }));
    await findDetails('Otter charm');

    expect(askedForBooks('compendiumPeekQuery')).toEqual([booksOf(panelIsOwn)]);
  });

  it(`asks with includeOwnBooks ${pageIsOwn} after another campaign was open in between`, async () => {
    const { askedForBooks, router } = await openFromPanel();

    await act(() => router.navigate('/campaigns/campaign-2'));
    await screen.findByText('Nothing chosen yet');
    await act(() => router.navigate(-1));
    await findDetails('Otter charm');

    await waitFor(() =>
      expect(askedForBooks('compendiumPeekQuery')).toEqual([booksOf(panelIsOwn), booksOfTheReader, booksOf(pageIsOwn)]),
    );
  });
});

it('opens a stat block from the sheet of a character without a campaign in the campaign of the page', async () => {
  const { user, askedWith } = setUp(false, otherInPanelPath, null);
  const panel = await findDetails('Bram');

  const link = await within(panel).findByRole('link', { name: 'the guard' });
  await act(() => user.click(link));
  await findDetails('Harbour Guard');

  expect(new Set(askedWith('statblockPeekQuery', 'campaignId'))).toEqual(new Set(['campaign-1']));
});
