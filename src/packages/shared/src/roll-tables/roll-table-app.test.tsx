import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterPlay, DerivedStats, RollTableResult } from '@lorewyrm/plugin-api';

import {
  articleFixture,
  campaignFixture,
  characterFixture,
  combatantFixture,
  createFixtureApi,
  encounterFixture,
  sessionFixture,
  sessionRunFixture,
  statblockFixture,
  worldFixture,
} from '../test/api-fixtures';
import { bookQueries } from '../test/book-fixtures';
import { createCharacterMutations } from '../test/character-api';
import { entryFixture } from '../test/compendium-fixtures';
import { createEncounterMutations } from '../test/encounter-api';
import { renderApp } from '../test/render-app';
import { createSessionMutations } from '../test/session-api';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../test/test-plugin-host';

const dnd = testBundleWithPackEntries('dnd-2024');
const campaignPath = '/campaigns/campaign-1';

const item = (id: string, name: string, overrides: object = {}) =>
  entryFixture({ id, name, type: 'item', description: null, data: null, facets: [], ...overrides });

const table = (id: string, name: string, ...results: RollTableResult[]) =>
  item(id, name, {
    type: 'chance-table',
    rollTable: JSON.stringify({
      dice: '1d1',
      rows: [{ when: 1, results }],
    }),
  });

const rope = item('dnd-2024:item:rope', 'Silk Rope');
const chart = item('dnd-2024:item:chart', 'Star Chart', { restricted: true });
const pockets = table('dnd-2024:chance-table:pockets', 'Pockets', { entry: rope.id, count: 2 });
const chest = table(
  'dnd-2024:chance-table:chest',
  'Old Chest',
  { money: '3d1', times: 14, currency: { en: 'gp' } },
  { entry: chart.id },
  { table: pockets.id },
);
const compendium = [rope, chart, pockets, chest];
const entryPath = `${campaignPath}/compendium/entries/${encodeURIComponent(chest.id)}`;
const received = '3 items';

type Loot = { entryId: string | null; text: string | null; count: number; carriers?: number | null };
type Call = { name: string; input: { id: string; add?: Loot[]; remove?: Loot[]; combatants?: { loot: Loot[] }[] } };

const loot = (entryId: string | null, text: string | null, count: number, carriers: number | null) => ({
  entryId,
  text,
  count,
  carriers,
});
const fromChest = (carriers: number | null) => [
  loot(null, '42 gp', 1, carriers),
  loot(null, 'Star Chart', 1, carriers),
  loot(rope.id, null, 2, carriers),
];

type Options = { path: string; campaign?: object; extra?: ReturnType<typeof item>[] };

function open({ path, campaign: overrides = {}, extra = [] }: Options) {
  const rulePlugin = rulePluginFixture(dnd);
  const stats: DerivedStats = { values: { initiative: 2 }, resources: { hitPoints: { max: 28 } } };
  const aria = characterFixture({
    id: 'character-1',
    name: 'Aria',
    status: 'ACTIVE',
    rulePlugin,
    play: JSON.stringify({ inventory: {} }),
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: dnd.manifest.version,
      stats: JSON.stringify(stats),
      rolls: '[]',
    },
  });
  const characters = [aria];
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
    rulePlugin,
    characters,
    statblocks: [statblockFixture({ name: 'Harbour Guard' })],
    encounters: [encounterFixture({ combatants: [combatantFixture()] })],
    sessions: [sessionFixture({ run: sessionRunFixture() })],
    ...overrides,
  });
  const vex = articleFixture({
    id: 'vex',
    name: 'Captain Vex',
    category: 'PERSON',
    isCampaignArticle: true,
    npc: { __typename: 'Npc', loot: [] },
  });
  const encounters = createEncounterMutations(campaign);
  const sessions = createSessionMutations(campaign);
  const sheets = createCharacterMutations(characters, JSON.parse('{}') as never, rulePlugin);
  const calls: Call[] = [];
  const combatantLoot: Loot[] = [];
  const books = bookQueries(
    true,
    'campaign-1',
    `Look into the [chest](entry:${chest.id}) and at a [rope](entry:${rope.id}).`,
  );
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [campaign],
      articles: [vex],
      compendium: [...compendium, ...extra],
      onQuery: (name, variables) => {
        if (!path.includes('/books/')) {
          return {};
        }
        // The entries are those of this test, not those of the books
        const { compendiumEntries: _all, compendiumEntriesByIds: _byIds, ...book } = books(name, variables);
        return book;
      },
      onMutation: (name, variables) => {
        const input = variables.input as Call['input'];
        if (name === 'useChangeCombatantLootMutation') {
          calls.push({ name: 'changeCombatantLoot', input });
          combatantLoot.push(...(input.add ?? []));
          const [encounter] = campaign.encounters;
          const saved = combatantFixture({
            loot: combatantLoot.map((one) => ({ __typename: 'LootItem', ...one, carriers: one.carriers ?? null })),
          });
          campaign.encounters = [{ ...encounter!, combatants: [saved] }];
          return { changeCombatantLoot: { encounter: campaign.encounters[0], errors: null } };
        }
        if (name === 'useChangeNpcLootMutation') {
          calls.push({ name: 'changeNpcLoot', input });
          return { changeNpcLoot: { article: vex, errors: null } };
        }
        if (name.startsWith('useChangeCharacter')) {
          return sheets.onMutation!(name, variables);
        }
        return name.includes('Encounter')
          ? encounters.onMutation!(name, variables)
          : sessions.onMutation!(name, variables);
      },
    }),
  });
  const inventory = () => (JSON.parse(characters[0]!.play!) as CharacterPlay).inventory;

  return { ...app, calls, encounters, sheets, inventory, user: userEvent.setup() };
}

const rows = () => within(screen.getByRole('table', { name: 'Rows of Old Chest' }));
const announced = () => screen.getAllByRole('status').map((status) => status.textContent);

async function findUndoOf(title: string) {
  const toast = (await screen.findAllByText(title)).at(-1)!.closest<HTMLElement>('li')!;
  return within(toast).getByRole('button', { name: 'Undo' });
}

async function undo(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(await findUndoOf(title));
}

async function addTo(user: ReturnType<typeof userEvent.setup>, target: string) {
  await user.click(await screen.findByRole('button', { name: 'Add to loot' }));
  await user.click(await screen.findByRole('menuitem', { name: target }));
}

async function rollChest(options: Partial<Options> = {}) {
  const app = open({ path: entryPath, ...options });
  await app.user.click(await screen.findByRole('button', { name: 'Roll' }));
  return app;
}

describe('a random table in the compendium', () => {
  it('rolls with its nested tables, marks the row and says the outcome', async () => {
    const { user, container } = await rollChest();

    expect(await screen.findByRole('button', { name: 'Roll again: Old Chest' })).toHaveTextContent('Roll again');
    expect(screen.getByRole('button', { name: 'Roll again: Old Chest' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Roll again: Pockets' })).toBeInTheDocument();
    expect(screen.getAllByText('d1: 1')).toHaveLength(2);
    expect(rows().getByRole('row', { current: true })).toHaveTextContent('1 (drawn)');
    expect(announced()).toContain('Rolled 1 on Old Chest: 42 gp, Star Chart, 2 × Silk Rope');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Choose a row of Pockets' }));
    await user.click(within(screen.getByRole('group', { name: 'Rows' })).getByRole('button'));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Choose a row of Pockets' })).toHaveFocus());
    expect(screen.getByText('Chosen')).toBeInTheDocument();
    expect(announced()).toContain('Chose a row of Pockets: 2 × Silk Rope');
  });

  it('keeps the focus when the first row is chosen by hand', async () => {
    const { user } = open({ path: entryPath });

    await user.click(await screen.findByRole('button', { name: 'Choose a row of Old Chest' }));
    await user.click(within(screen.getByRole('group', { name: 'Rows' })).getByRole('button'));

    await waitFor(() => expect(screen.queryByRole('group', { name: 'Rows' })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Roll again: Old Chest' })).toHaveFocus());
  });

  it('shows only the name of a locked entry', async () => {
    await rollChest();

    expect(await rows().findByText('Star Chart')).toBeInTheDocument();
    expect(rows().queryByRole('link', { name: 'Star Chart' })).not.toBeInTheDocument();
    expect(rows().queryByRole('button', { name: 'Star Chart' })).not.toBeInTheDocument();
  });

  it('shows a player the rows but nothing to roll', async () => {
    open({ path: entryPath, campaign: { viewerRole: 'PLAYER', viewerCanEdit: false } });

    expect(await screen.findByRole('table', { name: 'Rows of Old Chest' })).toHaveTextContent('3d1 × 14 gp');
    expect(screen.queryByRole('button', { name: /^Roll|^Choose/ })).not.toBeInTheDocument();
  });

  it('adds the result to the loot of an NPC, and undo takes out what was added', async () => {
    const { user, calls } = await rollChest();

    await addTo(user, 'Captain Vex');
    await undo(user, `Captain Vex received ${received}`);

    await waitFor(() => expect(calls).toHaveLength(2));
    const added = fromChest(null);
    expect(calls).toEqual([
      { name: 'changeNpcLoot', input: { id: 'vex', add: added } },
      { name: 'changeNpcLoot', input: { id: 'vex', remove: added } },
    ]);
  });

  it('gives the result to a combatant, who carries it alone', async () => {
    const { user, calls } = await rollChest();

    await addTo(user, 'Harbour Guard · Ambush at the docks');

    await screen.findAllByText(`Harbour Guard · Ambush at the docks received ${received}`);
    expect(calls).toEqual([
      { name: 'changeCombatantLoot', input: { id: 'encounter-1', combatantId: 'combatant-1', add: fromChest(1) } },
    ]);
  });

  it('gives a character everything in one change, and undo takes it out again', async () => {
    const { user, inventory, sheets } = await rollChest();

    await addTo(user, 'Aria');
    await screen.findByText(`Aria received ${received}`);

    expect(Object.values(inventory()!)).toEqual([
      { name: '42 gp', quantity: 1 },
      { name: 'Star Chart', quantity: 1 },
      { entry: rope.id, quantity: 2 },
    ]);
    expect(sheets.calls).toHaveLength(1);
    await undo(user, `Aria received ${received}`);
    await waitFor(() => expect(inventory()).toEqual({}));
  });
});

async function pickInDialog(user: ReturnType<typeof userEvent.setup>, name = /Old Chest/) {
  await user.click(await screen.findByRole('button', { name: 'Roll a table' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Roll a table' }));
  await user.click(await dialog.findByRole('option', { name }));
  await user.click(await dialog.findByRole('button', { name: 'Roll' }));
  return dialog;
}

const savedLoot = (calls: { name: string; input: unknown }[]) =>
  calls
    .filter(({ name }) => name === 'changeEncounterCombatants')
    .map(({ input }) => (input as Call['input']).combatants![0]!.loot);

describe('a random table in the encounter builder', () => {
  it('adds to a combatant of this encounter through the builder, with undo', async () => {
    const { user, encounters } = open({ path: `${campaignPath}/encounters/encounter-1` });

    await pickInDialog(user);
    await addTo(user, 'Harbour Guard');

    await waitFor(() => expect(savedLoot(encounters.calls)).toEqual([fromChest(1)]));
    expect(screen.queryByRole('menuitem', { name: 'Aria' })).not.toBeInTheDocument();
    await undo(user, `Harbour Guard received ${received}`);
    await waitFor(() => expect(savedLoot(encounters.calls).at(-1)).toEqual([]));
  });

  it('gives the focus back when the dialog closes', async () => {
    const { user } = open({ path: `${campaignPath}/encounters/encounter-1` });

    await pickInDialog(user);
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Roll a table' })).toHaveFocus());
  });

  it('keeps what the compendium beside it has just added when a combatant changes', async () => {
    const { user, calls, encounters } = open({
      path: `${campaignPath}/encounters/encounter-1?tool=details&entry=${encodeURIComponent(`compendium:${chest.id}`)}`,
    });
    await user.click(await screen.findByRole('button', { name: 'Roll' }));

    await addTo(user, 'Harbour Guard · Ambush at the docks');
    await user.click(screen.getByRole('radio', { name: 'Ally' }));

    await waitFor(() => expect(savedLoot(encounters.calls)).toEqual([fromChest(1)]));
    expect(calls).toHaveLength(1);
  });
});

describe('a random table while running a session', () => {
  it('offers the combatants and shows the new loot without a reload', async () => {
    const { user, calls } = open({
      path: `${campaignPath}/sessions/session-1/run?tab=initiative&encounter=encounter-1`,
    });
    await user.click(await screen.findByRole('button', { name: 'Start the fight' }));
    await user.click(await screen.findByRole('button', { name: /^Loot/ }));

    await pickInDialog(user);
    await addTo(user, 'Harbour Guard · Ambush at the docks');
    await screen.findAllByText(`Harbour Guard · Ambush at the docks received ${received}`);

    const section = within(await screen.findByRole('region', { name: 'Loot' }));
    expect(await section.findByText('42 gp')).toBeInTheDocument();
    expect(section.getByText('Silk Rope')).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['changeCombatantLoot']);
  });
});

describe('a random table in the form of an NPC', () => {
  it('adds to the draft, with undo', async () => {
    const { user } = open({ path: `${campaignPath}/npcs/new` });

    await pickInDialog(user);
    await user.click(await screen.findByRole('button', { name: 'Add to loot' }));

    const added = within(await screen.findByRole('list', { name: 'Loot' }));
    expect(added.getByText('42 gp')).toBeInTheDocument();
    expect(added.getByText('2 × Silk Rope')).toBeInTheDocument();
    await undo(user, `This NPC received ${received}`);
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Loot' })).not.toBeInTheDocument());
  });

  it('takes the undo away with the form', async () => {
    const { user } = open({ path: `${campaignPath}/npcs/new` });

    // Another table, as the toast of the test before may still be there
    await pickInDialog(user, /Pockets/);
    await user.click(await screen.findByRole('button', { name: 'Add to loot' }));
    const undoButton = await findUndoOf('This NPC received 2 × Silk Rope');
    // React goes on with a page that waits for its data only in an awaited act
    await act(() => user.click(screen.getByRole('button', { name: 'Cancel' })));
    const discard = await screen.findByRole('button', { name: 'Discard' });
    await act(() => user.click(discard));

    await waitFor(() => expect(undoButton).not.toBeInTheDocument());
  });
});

describe('a random table linked in a book', () => {
  const reader = `${campaignPath}/compendium/books/dnd-2024%3Asample-book/deep/caves`;

  it('is offered below the section and rolls in a dialog', async () => {
    const { user } = open({ path: reader });

    await user.click(await screen.findByRole('button', { name: 'Roll on Old Chest' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Roll a table' }));
    await user.click(await dialog.findByRole('button', { name: 'Roll' }));

    expect(dialog.getByRole('button', { name: 'Roll again: Old Chest' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Roll on Silk Rope' })).not.toBeInTheDocument();
  });

  it('is not offered to a player', async () => {
    open({ path: reader, campaign: { viewerRole: 'PLAYER', viewerCanEdit: false } });

    await screen.findByRole('heading', { name: 'Caves' });
    expect(screen.queryByRole('button', { name: /^Roll on/ })).not.toBeInTheDocument();
  });
});
