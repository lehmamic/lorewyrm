import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  articleFixture,
  campaignFixture,
  characterFixture,
  createFixtureApi,
  noVitalsFixture,
  statblockFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { findDetails } from '../../test/find-details';
import { findUndoButton } from '../../test/find-undo-button';
import {
  createNpcStatblockMutations,
  statblockFixtureOfEntry,
  wardenEntryFixture,
  wardenId,
} from '../../test/npc-statblock-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const campaign = '/campaigns/campaign-1';
const npcPage = `${campaign}/npcs/vex`;
const panelOfVex = `tool=details&entry=${encodeURIComponent('article:vex')}`;
const ofEntry = statblockFixtureOfEntry(wardenId);
const ofCharacter = {
  ...ofEntry,
  entryId: null,
  characterId: 'sheet',
  character: { __typename: 'Character', id: 'sheet', name: 'Vex', status: 'ACTIVE' },
};
const ofOwnStatblock = { ...ofEntry, entryId: null, statblockId: 'statblock-1' };

function setUp({
  path = campaign,
  statblock = ofEntry as Record<string, unknown> | null,
  isPlayer = false,
  vitals = {} as Record<string, unknown>,
} = {}) {
  const rulePlugin = rulePluginFixture(testBundle(statblock === ofCharacter ? 'dnd-2024' : 'mausritter'));
  const systemId = statblock === ofCharacter ? 'dnd-2024' : 'mausritter';
  const sheet = characterFixture({
    id: 'sheet',
    name: 'Vex',
    status: 'ACTIVE',
    owner: null,
    npcArticleId: 'vex',
    rulePlugin,
    draft: null,
    state: JSON.stringify({ systemId, level: 2, values: {}, choices: {}, entries: [] }),
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: testBundle('dnd-2024').manifest.version,
      stats: JSON.stringify({ values: {}, resources: { hitPoints: { max: 40 } } }),
      rolls: '[]',
    },
  });
  const vex = articleFixture({
    id: 'vex',
    name: 'Captain Vex',
    category: 'PERSON',
    isCampaignArticle: true,
    viewerCanEdit: !isPlayer,
    status: 'PUBLISHED',
    content: 'Waits at the winch.',
    npc: {
      __typename: 'NpcDetails',
      appearance: null,
      background: null,
      motivation: null,
      relationships: null,
      rumours: null,
      secret: isPlayer ? null : 'Works for the crown.',
      loot: [],
      statblock: isPlayer ? null : statblock,
      vitals: isPlayer ? null : noVitalsFixture(vitals),
    },
  });
  const articles = [vex];
  const npcs = createNpcStatblockMutations(articles);
  const characters = [sheet];
  const played = createCharacterMutations(characters, JSON.parse('{}') as never, rulePlugin);
  const app = renderApp({
    path: `${path}?${panelOfVex}`,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: systemId, name: 'Rules' },
          rulePlugin,
          viewerRole: isPlayer ? 'PLAYER' : 'OWNER',
          characters,
          statblocks: [statblockFixture({ id: 'statblock-1', name: 'Goblin' })],
        }),
      ],
      compendium: [wardenEntryFixture()],
      articles,
      onMutation: (name, variables) =>
        name.startsWith('useChangeCharacter') ? played.onMutation!(name, variables) : npcs.onMutation(name, variables),
    }),
  });

  return { ...app, calls: npcs.calls, characterCalls: played.calls, user: userEvent.setup() };
}

const panel = () => findDetails('Captain Vex');
const inPanel = async (name: string) => within(await panel()).findByRole('region', { name });
const comesBefore = (first: Node, second: Node) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('an NPC in the details panel', () => {
  it('shows its stat block before every text', async () => {
    const { container } = setUp();

    const block = await inPanel('Stat block');
    const details = await panel();

    expect(await within(block).findByRole('progressbar', { name: /Hit points/ })).toBeInTheDocument();
    expect(comesBefore(block, within(details).getByText('Waits at the winch.'))).toBe(true);
    expect(comesBefore(block, within(details).getByRole('region', { name: 'Behind the screen' }))).toBe(true);
    expect(within(details).getAllByRole('heading', { name: 'Stat block' })).toHaveLength(1);
    expect(within(block).queryByText('Captain Vex')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('changes hit points for the page beside it, and resets them with undo', async () => {
    const { user, calls } = setUp({ path: npcPage });
    const block = within(await inPanel('Stat block'));
    const onPage = within(await within(screen.getByRole('main')).findByRole('region', { name: 'Character sheet' }));
    const bar = await onPage.findByRole('progressbar', { name: /Hit points/ });
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuemax', '5'));

    await user.type(await block.findByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '2');
    await user.click(block.getByRole('button', { name: 'Damage Captain Vex' }));

    await waitFor(() => expect(calls.at(-1)).toMatchObject({ name: 'changeNpcVitals', input: { damage: 2 } }));
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '3'));

    await user.click(block.getByRole('button', { name: 'Reset hit points and conditions' }));
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '5'));
    const toast = (await screen.findByText('Reset hit points and conditions of Captain Vex')).closest('li')!;
    await user.click(await findUndoButton(toast));
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '3'));
  });

  it('shows a player no stat block', async () => {
    setUp({ isPlayer: true });

    const details = await panel();
    expect(await within(details).findByText('Waits at the winch.')).toBeInTheDocument();

    expect(within(details).queryByRole('region', { name: /Stat block|Character sheet/ })).not.toBeInTheDocument();
    expect(within(details).queryByText('Game masters only')).not.toBeInTheDocument();
  });

  it('keeps the order of the page', async () => {
    setUp({ path: npcPage });

    const main = within(screen.getByRole('main'));
    const sheet = await main.findByRole('region', { name: 'Character sheet' });
    const block = main.getByRole('region', { name: 'Stat block' });

    expect(comesBefore(main.getByText('Waits at the winch.'), sheet)).toBe(true);
    expect(comesBefore(sheet, block)).toBe(true);
  });

  it('calls it a character sheet when it has hit points and no stat block', async () => {
    setUp({ statblock: null, vitals: { maximumHitPoints: 12 } });

    const bar = await within(await inPanel('Character sheet')).findByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemax', '12');
  });

  it('changes the hit points of its character and opens the sheet in the panel', async () => {
    const { user, router, characterCalls } = setUp({ statblock: ofCharacter });
    const block = within(await inPanel('Stat block'));

    await user.type(await block.findByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '4');
    await user.click(block.getByRole('button', { name: 'Damage Captain Vex' }));

    await waitFor(() => expect(characterCalls.map(({ name }) => name)).toEqual(['changeCharacterPlay']));
    expect(block.queryByRole('button', { name: 'Reset hit points and conditions' })).not.toBeInTheDocument();

    await user.click(await block.findByRole('link', { name: 'Vex' }));

    await findDetails('Vex');
    expect(router.state.location.pathname).toBe(campaign);
  });

  it('opens its own stat block in the panel', async () => {
    const { user, router } = setUp({ statblock: ofOwnStatblock });
    const block = within(await inPanel('Stat block'));

    await user.click(await block.findByRole('link', { name: 'Goblin' }));

    await findDetails('Goblin');
    expect(router.state.location.pathname).toBe(campaign);
  });
});
