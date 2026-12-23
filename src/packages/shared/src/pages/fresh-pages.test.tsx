import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, DerivedStats } from '@lorewyrm/plugin-api';

import {
  campaignFixture,
  characterFixture,
  createFixtureApi,
  invitationFixture,
  sessionFixture,
  statblockFixture,
  workflowDraftFixture,
} from '../test/api-fixtures';
import { emberDart } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../test/test-plugin-host';

const campaign = '/campaigns/campaign-1';
const longerThanSuspenseThrottle = 700;

const hero: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {},
  entries: [],
};
const stats: DerivedStats = { values: { level: 1 }, resources: {}, texts: {}, entries: [{ id: emberDart.id }] };

function open(path: string) {
  const rulePlugin = rulePluginFixture(testBundle('dnd-2024'));
  const finished = { name: 'Aria', status: 'ACTIVE', state: JSON.stringify(hero), draft: null, rulePlugin };
  const fetchGraphQL = createFixtureApi({
    campaigns: [
      campaignFixture({
        rulePlugin,
        characters: [
          characterFixture({ rulePlugin, draft: workflowDraftFixture({ state: JSON.stringify(hero) }) }),
          characterFixture({ id: 'character-2', ...finished }),
        ],
        sessions: [sessionFixture()],
        statblocks: [statblockFixture()],
      }),
    ],
    compendium: [emberDart],
    invitations: [invitationFixture()],
  });
  renderApp({
    path,
    fetchGraphQL,
    isStrict: true,
    createPluginHost: () =>
      createTestPluginHost([], {
        deriveStats: vi.fn(() => Promise.resolve(stats)),
        describeRolls: vi.fn(() => Promise.resolve([])),
      }),
  });

  return (query: string) => fetchGraphQL.mock.calls.filter(([request]) => request.query.includes(`query ${query}(`));
}

describe('Pages that always load from the server', () => {
  it.each([
    ['the creation flow', '/characters/character-1/workflow', ['characterWorkflowPageQuery'], 'heading', 'Class'],
    ['an invitation', '/invitations/token-1', ['invitationPageQuery'], 'button', /^Accept the invitation/],
    ['a session log', `${campaign}/sessions/session-1?writeLog=1`, ['newSessionLogQuery'], 'form', /^New/],
    ['a printed character sheet', '/characters/character-2/print', ['printCharacterPageQuery'], 'region', 'Page 1'],
    [
      'printed spells',
      '/characters/character-2/print/spells',
      ['printCharacterPageQuery', 'printCharacterSpellsQuery'],
      'article',
      'Ember Dart',
    ],
    [
      'printed compendium cards',
      `${campaign}/compendium/print?type=spell`,
      ['printCompendiumPageCampaignQuery', 'printCompendiumPageListQuery', 'printCompendiumPageCardsQuery'],
      'article',
      'Ember Dart',
    ],
    [
      'a printed stat block',
      `${campaign}/statblocks/statblock-1/print`,
      ['printStatblockPageCampaignQuery', 'printStatblockPageQuery'],
      'article',
      /./,
    ],
  ])('shows %s in strict mode and loads it once', async (_page, path, queries, role, name) => {
    const requestsOf = open(path);

    expect((await screen.findAllByRole(role, { name }))[0]).toBeVisible();
    await act(() => new Promise((resolve) => setTimeout(resolve, longerThanSuspenseThrottle)));

    expect(screen.getAllByRole(role, { name })[0]).toBeVisible();
    expect(queries.map((query) => [query, requestsOf(query).length])).toEqual(queries.map((query) => [query, 1]));
  });
});
