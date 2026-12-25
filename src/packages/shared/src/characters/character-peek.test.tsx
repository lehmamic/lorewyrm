import { waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, DerivedStats } from '@lorewyrm/plugin-api';

import { campaignFixture, characterFixture, createFixtureApi } from '../test/api-fixtures';
import { entryFixture } from '../test/compendium-fixtures';
import { findDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../test/test-plugin-host';

const charm = 'reed-ferry:keepsake:otter-charm';
const reedFerry = testBundle('reed-ferry');
const ruleSystem = { __typename: 'RuleSystem', id: 'reed-ferry', name: 'Rules' };
const hero: CharacterDraft = {
  systemId: 'reed-ferry',
  level: 1,
  values: { reach: 1 },
  choices: {},
  entries: [{ id: 'reed-ferry:crew:pole' }],
};
const stored: DerivedStats = { values: { reach: 7 }, entries: [{ id: charm }] };
const calculated: DerivedStats = { values: { reach: 2 }, entries: [] };
const lockedCharm = {
  __typename: 'LockedOption',
  entryId: charm,
  name: 'Otter charm',
  books: ['Sample Handbook'],
  isChosen: true,
  isItem: false,
};

function setUp(lockedOptions: Record<string, unknown>[]) {
  const rulePlugin = rulePluginFixture(reedFerry);
  const deriveStats = vi.fn(() => Promise.resolve(calculated));
  const character = characterFixture({
    name: 'Bram',
    ruleSystem,
    status: 'ACTIVE',
    viewerIsOwner: false,
    state: JSON.stringify(hero),
    draft: null,
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: reedFerry.manifest.version,
      stats: JSON.stringify(stored),
      rolls: '[]',
    },
    lockedOptions,
    rulePlugin,
  });
  renderApp({
    path: '/campaigns/campaign-1?tool=details&entry=character%3Acharacter-1',
    createPluginHost: () => createTestPluginHost([], { deriveStats, describeRolls: () => Promise.resolve([]) }),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem,
          rulePlugin,
          characters: [character],
        }),
      ],
      compendium: [
        entryFixture({
          id: charm,
          type: 'keepsake',
          name: 'Otter charm',
          restricted: true,
          description: null,
          data: null,
        }),
      ],
    }),
  });

  return { deriveStats };
}

describe('The sheet of a character in the details panel', () => {
  it('shows the stored values and the locked entry when an option is locked', async () => {
    const { deriveStats } = setUp([lockedCharm]);
    const panel = await findDetails('Bram');

    const entry = await within(panel).findByText('Otter charm');
    expect(entry.closest('li')).toHaveTextContent('Book not available');
    expect(panel).toHaveTextContent(/Reach\D*7/);
    expect(deriveStats).not.toHaveBeenCalled();
  });

  it('calculates when no option is locked', async () => {
    const { deriveStats } = setUp([]);
    const panel = await findDetails('Bram');

    await waitFor(() => expect(panel).toHaveTextContent(/Reach\D*2/));
    expect(deriveStats).toHaveBeenCalled();
    expect(within(panel).queryByText('Otter charm')).not.toBeInTheDocument();
  });
});
