import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  articleFixture,
  campaignFixture,
  combatantFixture,
  createFixtureApi,
  encounterFixture,
  noVitalsFixture,
  sessionFixture,
  sessionRunFixture,
  statblockFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { findDetails } from '../../test/find-details';
import { statblockFixtureOfEntry, wardenEntryFixture, wardenId } from '../../test/npc-statblock-api';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';
import {
  createTestPluginHost,
  rulePluginFixture,
  testBundle,
  testBundleWithPackEntries,
} from '../../test/test-plugin-host';

const dnd = testBundleWithPackEntries('dnd-2024');

const fighter = (fighterId: string, name: string, overrides: Record<string, unknown> = {}) => ({
  __typename: 'Fighter',
  fighterId,
  combatantId: 'combatant-1',
  characterId: null,
  entryId: null,
  statblockId: 'statblock-1',
  npcId: null,
  avatarImageId: null,
  name,
  number: 1,
  side: 'ENEMY',
  groupKey: fighterId,
  initiative: 10,
  initiativeBonus: 2,
  initiativeDice: null,
  maximumHitPoints: 8,
  statblockMaximumHitPoints: null,
  damage: 0,
  temporaryHitPoints: 0,
  conditions: [],
  isOut: false,
  npc: null,
  ...overrides,
});

function openFight({ damage = 0, maximum = null as number | null, held = Promise.resolve(), endedAt = '' } = {}) {
  const vex = articleFixture({
    id: 'vex',
    name: 'Captain Vex',
    category: 'PERSON',
    isCampaignArticle: true,
    npc: {
      __typename: 'NpcDetails',
      statblock: null,
      vitals: noVitalsFixture({ damage, maximumHitPoints: maximum }),
      loot: [{ __typename: 'LootItem', entryId: null, text: 'Sealed letter', count: 1 }],
    },
  });
  const vexFighter = fighter('vex-1', 'Captain Vex', {
    combatantId: null,
    statblockId: null,
    npcId: 'vex',
    initiative: 15,
    maximumHitPoints: maximum ?? 9,
    statblockMaximumHitPoints: 9,
    damage: endedAt ? 9 : damage,
    npc: vex,
  });
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
    rulePlugin: rulePluginFixture(dnd),
    linkTargets: [
      {
        __typename: 'LinkTarget',
        kind: 'ARTICLE',
        targetId: 'vex',
        name: 'Captain Vex',
        aliases: [],
        category: 'PERSON',
        isCampaignArticle: true,
      },
    ],
    statblocks: [statblockFixture({ name: 'Goblin' })],
    encounters: [encounterFixture({ combatants: [combatantFixture({ name: 'Goblin', quantity: 2 })] })],
    sessions: [
      sessionFixture({
        run: sessionRunFixture({
          fights: [
            {
              __typename: 'SessionFight',
              encounterId: 'encounter-1',
              round: 1,
              activeFighterId: 'goblin-1',
              endedAt: endedAt || null,
              removedFighters: endedAt ? [vexFighter] : [],
              lootMarks: [],
              fighters: [
                fighter('goblin-1', 'Goblin', { initiative: 20 }),
                ...(endedAt ? [] : [vexFighter]),
                fighter('goblin-2', 'Goblin', { number: 2 }),
              ],
            },
          ],
        }),
      }),
    ],
  });
  const sessions = createSessionMutations(campaign);
  const vitals: Record<string, unknown>[] = [];
  const app = renderApp({
    path: '/campaigns/campaign-1/sessions/session-1/run?tab=initiative&encounter=encounter-1',
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [campaign],
      articles: [vex],
      onMutation: async (name, variables) => {
        if (name !== 'useNpcVitalsMutation') {
          return sessions.onMutation!(name, variables);
        }
        const input = variables.input as Record<string, unknown>;
        vitals.push(input);
        await held;
        const { id: _, conditions, ...points } = input;
        const npc = vex.npc as Record<string, unknown>;
        vex.npc = {
          ...npc,
          vitals: noVitalsFixture({
            ...points,
            conditions: (conditions as object[]).map((one) => ({ __typename: 'FighterCondition', ...one })),
          }),
        };
        return { changeNpcVitals: { article: vex, errors: null } };
      },
    }),
  });

  return { ...app, ...sessions, vitals, user: userEvent.setup() };
}

const row = async (name: string) => {
  const list = await screen.findByRole('list', { name: `Fighters of ${name}` });
  return within(list);
};
const lastFight = (calls: { name: string; input: unknown }[]) =>
  calls.filter(({ name }) => name === 'changeSessionFight').at(-1)?.input as {
    activeFighterId: string;
    fighters: Record<string, unknown>[];
  };

describe('an NPC in a fight', () => {
  it('shows the values of its article', async () => {
    openFight({ damage: 4 });

    const bar = await (await row('Captain Vex')).findByRole('progressbar');

    expect(bar).toHaveAttribute('aria-valuenow', '5');
    expect(bar).toHaveAttribute('aria-valuemax', '9');
  });

  it('saves hit points on the article, keeps monsters in the fight and passes over who is down', async () => {
    const { user, vitals, calls } = openFight();
    const vex = await row('Captain Vex');
    await user.type(vex.getByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '20');

    await user.click(vex.getByRole('button', { name: 'Damage Captain Vex' }));
    await act(() => user.click(screen.getByRole('button', { name: 'Next turn' })));

    await waitFor(() => expect(lastFight(calls)?.activeFighterId).toBe('goblin-2'));
    expect(vitals).toEqual([expect.objectContaining({ id: 'vex', damage: 9, maximumHitPoints: null })]);
    const [goblin, npc] = lastFight(calls).fighters;
    expect(npc).toMatchObject({ damage: null, conditions: null, maximumHitPoints: null, temporaryHitPoints: null });
    expect(goblin).toMatchObject({ damage: 0, conditions: [], maximumHitPoints: 8 });
    expect(vex.getByText('Down')).toBeInTheDocument();
  });

  it('counts as down for the next turn before the damage is saved', async () => {
    let release = () => {};
    const { user, calls } = openFight({ held: new Promise<void>((resolve) => (release = resolve)) });
    const vex = await row('Captain Vex');
    await user.type(vex.getByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '9');

    await user.click(vex.getByRole('button', { name: 'Damage Captain Vex' }));
    await user.click(screen.getByRole('button', { name: 'Next turn' }));

    const goblin = screen.getByRole('listitem', { name: 'Goblin', current: 'step' });
    expect(within(goblin).getByRole('spinbutton', { name: 'Damage or healing for Goblin 2' })).toBeInTheDocument();
    expect(lastFight(calls)).toBeUndefined();
    release();
    await waitFor(() => expect(lastFight(calls)?.activeFighterId).toBe('goblin-2'));
  });

  it('falls back to the maximum of the stat block when the one of the game master is taken back', async () => {
    const { user, vitals } = openFight({ damage: 4, maximum: 12 });
    const vex = await row('Captain Vex');
    expect(await vex.findByRole('progressbar')).toHaveAttribute('aria-valuemax', '12');

    await user.click(vex.getByRole('button', { name: 'Change the maximum of Captain Vex' }));
    await user.clear(vex.getByRole('spinbutton', { name: 'Maximum hit points of Captain Vex' }));
    await user.click(vex.getByRole('button', { name: 'Set the maximum of Captain Vex' }));

    await waitFor(() => expect(vitals.at(-1)).toMatchObject({ maximumHitPoints: null, damage: 4 }));
    await waitFor(() => expect(vex.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '9'));
  });

  it('saves what an NPC took before the fight ends', async () => {
    let release = () => {};
    const { user, calls } = openFight({ held: new Promise<void>((resolve) => (release = resolve)) });
    const vex = await row('Captain Vex');
    await user.type(vex.getByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '9');
    await user.click(vex.getByRole('button', { name: 'Damage Captain Vex' }));

    await user.click(screen.getByRole('button', { name: 'End fight' }));

    expect(calls).toEqual([]);
    release();
    await screen.findByRole('heading', { name: 'This fight has ended' });
    expect(calls.map(({ name }) => name)).toEqual(['endSessionFight']);
  });

  it('keeps the loot of who was down when the fight ended, also after a reset on its page', async () => {
    openFight({ endedAt: '2026-12-01T21:00:00Z' });

    const loot = await screen.findByRole('list', { name: 'Loot of this fight' });

    expect(await within(loot).findByRole('listitem', { name: 'Sealed letter' })).toBeInTheDocument();
  });

  it('opens beside the fight, where its hit points and conditions change for both', async () => {
    const { user, vitals, router } = openFight({ damage: 4, maximum: 12 });
    const vex = await row('Captain Vex');

    await act(() => user.click(vex.getByRole('link', { name: 'Captain Vex' })));
    const panel = await findDetails('Captain Vex');
    const sheet = within(await within(panel).findByRole('region', { name: 'Character sheet' }));
    await user.click(await sheet.findByRole('button', { name: 'Add a condition' }));
    await user.click(await screen.findByRole('button', { name: 'Prone' }));
    await user.type(sheet.getByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '2');
    await user.click(sheet.getByRole('button', { name: 'Damage Captain Vex' }));

    await waitFor(() =>
      expect(vitals.at(-1)).toMatchObject({
        damage: 6,
        conditions: [{ entryId: 'dnd-2024:rule:prone', level: 1 }],
      }),
    );
    await waitFor(() => expect(vex.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '6'));
    expect(vex.getByText('Prone')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1/run');
  });

  it('keeps a condition given in the fight on the article', async () => {
    const { user, vitals } = openFight();
    const vex = await row('Captain Vex');

    await user.click(vex.getByRole('button', { name: 'Add a condition' }));
    await user.click(await screen.findByRole('button', { name: 'Prone' }));

    await waitFor(() =>
      expect(vitals.at(-1)).toMatchObject({ conditions: [{ entryId: 'dnd-2024:rule:prone', level: 1 }] }),
    );
  });

  it('keeps the damage of a monster in the fight only', async () => {
    const { user, vitals, calls } = openFight();
    const goblins = await screen.findByRole('listitem', { name: 'Goblin 2' });
    await user.type(within(goblins).getByRole('spinbutton', { name: 'Damage or healing for Goblin 2' }), '3');

    await user.click(within(goblins).getByRole('button', { name: 'Damage Goblin 2' }));

    await waitFor(() => expect(lastFight(calls)?.fighters.at(-1)).toMatchObject({ damage: 3 }));
    expect(vitals).toEqual([]);
  });
});

describe('the card of an NPC in a session', () => {
  it('shows the values with what was picked', async () => {
    const vex = articleFixture({
      id: 'vex',
      name: 'Captain Vex',
      category: 'PERSON',
      isCampaignArticle: true,
      npc: { statblock: statblockFixtureOfEntry(wardenId, { knack: ['stout-heart'] }), vitals: noVitalsFixture() },
    });
    const campaign = campaignFixture({
      ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
      rulePlugin: rulePluginFixture(testBundle('mausritter')),
      sessions: [
        sessionFixture({
          run: sessionRunFixture({
            path: [
              {
                __typename: 'SessionPathStep',
                stepId: 'step-1',
                sceneId: 'gate',
                sceneName: 'The gate',
                isSceneAvailable: true,
                note: null,
              },
            ],
            npcs: [{ __typename: 'SessionNpc', sceneId: 'gate', npcId: 'vex', name: 'Captain Vex' }],
          }),
        }),
      ],
    });
    const gate = articleFixture({ id: 'gate', name: 'The gate', category: 'SCENE', isCampaignArticle: true });

    renderApp({
      path: '/campaigns/campaign-1/sessions/session-1/run?tab=npcs',
      createPluginHost: () => createTestPluginHost([]),
      fetchGraphQL: createFixtureApi({
        worlds: [worldFixture()],
        campaigns: [campaign],
        articles: [gate, vex],
        compendium: [wardenEntryFixture()],
      }),
    });

    // The card of the name alone is replaced once the rules are loaded
    await waitFor(() =>
      expect(
        within(screen.getByRole('link', { name: 'Captain Vex' }).closest('li')!).getByText('7'),
      ).toBeInTheDocument(),
    );
  });
});
