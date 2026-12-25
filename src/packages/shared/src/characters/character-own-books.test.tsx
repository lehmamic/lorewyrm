import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { campaignFixture, characterFixture, createFixtureApi } from '../test/api-fixtures';
import { emberDart, entryFixture } from '../test/compendium-fixtures';
import { findDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const panelPath = '/campaigns/campaign-1?tool=details&entry=character%3Acharacter-1';
const emberTarget = {
  __typename: 'CompendiumLinkTarget',
  entryId: emberDart.id,
  replacedIds: [],
  type: 'spell',
  name: 'Ember Dart',
};
const charm = 'reed-ferry:keepsake:otter-charm';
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
  data: { details: { backstory: `Knows [Ember Dart](entry:${emberDart.id}).` } },
};

function setUp(viewerIsOwner: boolean, at = path) {
  const rulePlugin = rulePluginFixture(reedFerry);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      viewerIsOwner,
      state: JSON.stringify(hero),
      draft: null,
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: reedFerry.manifest.version,
        stats: JSON.stringify({ values: { reach: 1 } }),
        rolls: '[]',
      },
      rulePlugin,
    }),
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
        }),
      ],
      compendium: [emberDart, entryFixture({ id: charm, type: 'keepsake', name: 'Otter charm' })],
    }),
  });
  const askedWithOwnBooks = (query: string) =>
    vi
      .mocked(app.fetchGraphQL)
      .mock.calls.filter(([request]) => request.query.includes(`query ${query}(`))
      .map(([request]) => request.variables.includeOwnBooks);

  return { ...app, user: userEvent.setup(), askedWithOwnBooks };
}

describe.each([
  { whose: 'the character of someone else', viewerIsOwner: false },
  { whose: 'an own character', viewerIsOwner: true },
])('Entries opened from the sheet of $whose', ({ viewerIsOwner }) => {
  it(`asks for the details with includeOwnBooks ${viewerIsOwner}`, async () => {
    const { user, askedWithOwnBooks } = setUp(viewerIsOwner);

    const button = await screen.findByRole('button', { name: 'Details of Otter charm' });
    // Why: the details suspend, and React drops the retry when the click is not in an awaited act.
    await act(() => user.click(button));
    await findDetails('Otter charm');

    expect(new Set(askedWithOwnBooks('compendiumPeekQuery'))).toEqual(new Set([viewerIsOwner]));
  });

  it.each([
    { where: 'on the page', at: path },
    { where: 'in the side panel', at: panelPath },
  ])(`asks on hover $where with includeOwnBooks ${viewerIsOwner}`, async ({ at }) => {
    const { user, askedWithOwnBooks } = setUp(viewerIsOwner, at);

    await user.hover(await screen.findByRole('link', { name: 'Ember Dart' }));

    await waitFor(() => expect(askedWithOwnBooks('entrySummaryCompendiumQuery')).toEqual([viewerIsOwner]));
  });
});
