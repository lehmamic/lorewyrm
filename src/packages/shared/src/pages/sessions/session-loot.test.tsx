import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterPlay, DerivedStats } from '@lorewyrm/plugin-api';

import {
  articleFixture,
  type CampaignFixture,
  campaignFixture,
  characterFixture,
  combatantFixture,
  createFixtureApi,
  encounterCharacterFixture,
  encounterFixture,
  sessionFixture,
  sessionRunFixture,
  statblockFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { clickOutsideAct } from '../../test/click-outside-act';
import { entryFixture } from '../../test/compendium-fixtures';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import * as dice from '../../workflows/roll-dice';

const path = '/campaigns/campaign-1/sessions/session-1/run?tab=initiative&encounter=encounter-1';
const dnd = testBundleWithPackEntries('dnd-2024');
const stats: DerivedStats = { values: { initiative: 2 }, resources: { hitPoints: { max: 28 } } };
const amulet = entryFixture({
  id: 'dnd-2024:item:tide-amulet',
  type: 'item',
  name: 'Tide Amulet',
  data: null,
  rarity: { __typename: 'EntryRarity', level: 3, name: 'Rare' },
});
const gold = '2d6 gold pieces';
const text = (value: string, carriers: number | null = null) => ({
  __typename: 'LootItem',
  entryId: null,
  text: value,
  count: 1,
  carriers,
});

type Options = {
  loot?: ReturnType<typeof combatantFixture>['loot'];
  vexLoot?: object[];
  play?: CharacterPlay;
  hasCalculation?: boolean;
  campaign?: Partial<CampaignFixture>;
};

function openFight({
  loot = [text(gold), { __typename: 'LootItem', entryId: amulet.id, text: null, count: 1, carriers: 1 }],
  vexLoot = [{ __typename: 'LootItem', entryId: null, text: 'Sealed letter', count: 1 }],
  play = { inventory: {} },
  hasCalculation = true,
  campaign: overrides = {},
}: Options = {}) {
  const rulePlugin = rulePluginFixture(dnd);
  const calculation = {
    __typename: 'CharacterCalculation',
    pluginVersion: dnd.manifest.version,
    stats: JSON.stringify(stats),
    rolls: '[]',
  };
  const heroOf = (id: string, name: string) =>
    characterFixture({
      id,
      name,
      status: 'ACTIVE',
      rulePlugin,
      play: JSON.stringify(play),
      calculation: hasCalculation ? calculation : null,
    });
  const characters = [heroOf('character-1', 'Aria'), heroOf('character-2', 'Bram')];
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
    rulePlugin,
    characters,
    statblocks: [statblockFixture({ name: 'Harbour Guard' })],
    encounters: [
      encounterFixture({
        combatants: [
          combatantFixture({ quantity: 2, loot }),
          combatantFixture({ id: 'combatant-2', name: 'Captain Vex', statblockId: null, npcId: 'vex' }),
        ],
        party: [
          encounterCharacterFixture({ name: 'Aria', takesPart: false }),
          encounterCharacterFixture({ characterId: 'character-2', name: 'Bram' }),
        ],
      }),
    ],
    sessions: [sessionFixture({ run: sessionRunFixture() })],
    ...overrides,
  });
  const sessions = createSessionMutations(campaign);
  const sheets = createCharacterMutations(characters, JSON.parse('{}') as never, rulePlugin);
  const failing = new Set<string>();
  const vex = articleFixture({
    id: 'vex',
    name: 'Captain Vex',
    category: 'PERSON',
    isCampaignArticle: true,
    npc: { __typename: 'Npc', loot: vexLoot },
  });
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [campaign],
      articles: [vex],
      compendium: [amulet],
      onQuery: (name) => {
        if (failing.has(name)) {
          throw new Error('No connection');
        }
        return {};
      },
      onMutation: (name, variables) =>
        name.startsWith('useChangeCharacter')
          ? sheets.onMutation!(name, variables)
          : sessions.onMutation!(name, variables),
    }),
  });
  const marks = () =>
    sessions.calls.filter(({ name }) => name === 'markSessionFightLoot').map(({ input }) => input.marks as object[]);
  const handOutElsewhere = (...lootMarks: object[]) => {
    const [session] = campaign.sessions as unknown as { run: { fights: object[] } }[];
    session!.run.fights = session!.run.fights.map((fight) => ({
      ...fight,
      lootMarks: lootMarks.map((given) => ({ __typename: 'LootMark', ...given })),
    }));
  };
  const inventoryOf = (id: string) =>
    (JSON.parse(characters.find((character) => character.id === id)!.play!) as CharacterPlay).inventory;

  return {
    ...app,
    ...sessions,
    sheets,
    marks,
    handOutElsewhere,
    inventoryOf,
    failing,
    campaign,
    user: userEvent.setup(),
  };
}

const mark = (fighterId: string, overrides: object = {}) => ({
  fighterId,
  entryId: null,
  text: gold,
  number: 1,
  rolls: [],
  isHandedOut: true,
  characterId: null,
  ...overrides,
});

const section = () => within(screen.getByRole('region', { name: 'Loot' }));
const list = (name: string) => within(section().getByRole('list', { name }));
const itemsOf = (name: string) =>
  list(name)
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('aria-label'));
const line = (name: string, group = 'Loot of this fight') => within(list(group).getByRole('listitem', { name }));
const undo = async (title: string) => {
  const toast = (await screen.findAllByText(title)).at(-1)!.closest<HTMLElement>('li')!;
  return within(toast).getByRole('button', { name: 'Undo' });
};

async function startFight(options: Options = {}) {
  const app = openFight(options);
  await app.user.click(await screen.findByRole('button', { name: 'Start the fight' }));
  await screen.findByRole('list', { name: 'Order of initiative' });
  return app;
}

async function endFight(options: Options = {}) {
  const app = await startFight(options);
  await app.user.click(screen.getByRole('button', { name: 'End fight' }));
  await screen.findByRole('heading', { name: 'This fight has ended' });
  await screen.findByRole('list', { name: 'Loot of this fight' });
  return app;
}

async function openGiving(user: ReturnType<typeof userEvent.setup>, item: string) {
  // The names of the entries come after the list.
  const given = await waitFor(() => line(item));
  await user.click(given.getByRole('button', { name: `Give ${item}` }));
  return within(await screen.findByRole('dialog', { name: `Give ${item} to a character` }));
}

async function giveTo(user: ReturnType<typeof userEvent.setup>, item: string, character: string) {
  const popover = await openGiving(user, item);
  await user.click(popover.getByRole('button', { name: character }));
}

describe('SessionRunPage, loot after a fight', () => {
  it('sums up everything with its origin, also the loot of the article of an NPC', async () => {
    const { container } = await endFight();

    await waitFor(() => expect(itemsOf('Loot of this fight')).toEqual([gold, 'Tide Amulet', 'Sealed letter']));
    expect(line(gold).getByText('× 2')).toBeInTheDocument();
    expect(line(gold).getByText('Harbour Guard 1, 2')).toBeInTheDocument();
    expect(line('Tide Amulet').getByText('Harbour Guard 1')).toBeInTheDocument();
    expect(line('Tide Amulet').getByText('Rare')).toBeInTheDocument();
    expect(line('Sealed letter').getByText('Captain Vex')).toBeInTheDocument();
    expect(section().getByText('0 of 4 handed out')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('rolls the dice of each opponent and shows the sum', async () => {
    vi.spyOn(dice, 'rollDice').mockReturnValueOnce(9).mockReturnValueOnce(7).mockReturnValue(3);
    const { user, marks } = await endFight();
    await user.click(line(gold).getByRole('button', { name: `Roll ${gold}: 2 × 2d6` }));

    expect(line(gold).getByText('16 gold pieces')).toBeInTheDocument();
    await waitFor(() =>
      expect(marks()).toEqual([
        [
          mark('combatant-1-1', { rolls: [9], isHandedOut: false }),
          mark('combatant-1-2', { rolls: [7], isHandedOut: false }),
        ],
      ]),
    );
    await user.click(line(gold).getByRole('button', { name: `Roll again: ${gold}` }));
    expect(line(gold).getByText('6 gold pieces')).toBeInTheDocument();
  });

  it('checks a line off and opens it again', async () => {
    const { user, marks } = await endFight();
    const check = () => line(gold).getByRole('checkbox', { name: `${gold} handed out` });

    await user.click(check());
    expect(check()).toBeChecked();
    expect(check()).toHaveFocus();
    expect(line(gold).getByText('Handed out: 2')).toBeInTheDocument();
    expect(line(gold).queryByRole('button')).not.toBeInTheDocument();
    await waitFor(() => expect(section().getByText('2 of 4 handed out')).toBeInTheDocument());

    await user.click(check());
    expect(check()).not.toBeChecked();
    await waitFor(() =>
      expect(marks()).toEqual([
        [mark('combatant-1-1'), mark('combatant-1-2')],
        [mark('combatant-1-1', { isHandedOut: false }), mark('combatant-1-2', { isHandedOut: false })],
      ]),
    );
    expect(screen.queryByText(/is open again/)).not.toBeInTheDocument();
  });

  it('takes the check mark back when it could not be saved', async () => {
    const { user, failures } = await endFight();
    failures.set('markSessionFightLoot', 'The fight is gone.');

    await user.click(line(gold).getByRole('checkbox'));

    expect(await screen.findByText('The fight is gone.')).toBeInTheDocument();
    expect(line(gold).getByRole('checkbox')).not.toBeChecked();
  });

  it('gives an entry to a character, and undo takes it out of the inventory again', async () => {
    const { user, marks, inventoryOf } = await endFight();

    const popover = await openGiving(user, 'Tide Amulet');
    // Who fought is offered first
    expect(popover.getAllByRole('button').map((button) => button.textContent)).toEqual(['Bram', 'Aria']);
    await user.click(popover.getByRole('button', { name: 'Aria' }));

    expect(line('Tide Amulet').getByText('Given to Aria: 1')).toBeInTheDocument();
    await waitFor(() => expect(line('Tide Amulet').getByRole('checkbox')).toHaveFocus());
    const undoButton = await undo('Aria received Tide Amulet');
    expect(Object.values(inventoryOf('character-1')!)).toEqual([{ entry: amulet.id, quantity: 1 }]);
    const given = mark('combatant-1-1', { entryId: amulet.id, text: null, characterId: 'character-1' });
    expect(marks()).toEqual([[given]]);

    await user.click(undoButton);
    await waitFor(() => expect(marks()).toHaveLength(2));
    expect(inventoryOf('character-1')).toEqual({});
    expect(marks()[1]).toEqual([expect.objectContaining({ ...given, isHandedOut: false, characterId: null })]);
    await waitFor(() => expect(line('Tide Amulet').getByRole('checkbox')).not.toBeChecked());
  });

  it('gives each carrier’s amount of an entry and says how many were received', async () => {
    const loot = [{ __typename: 'LootItem', entryId: amulet.id, text: null, count: 3, carriers: null }];
    const { user, marks, inventoryOf } = await endFight({ loot });
    await waitFor(() => expect(line('3 × Tide Amulet').getByText('× 2')).toBeInTheDocument());

    await giveTo(user, '3 × Tide Amulet', 'Aria');

    await undo('Aria received 6 × Tide Amulet');
    expect(line('3 × Tide Amulet').getByText('Given to Aria: 6')).toBeInTheDocument();
    expect(Object.values(inventoryOf('character-1')!)).toEqual([{ entry: amulet.id, quantity: 6 }]);
    const given = (fighterId: string) =>
      mark(fighterId, { entryId: amulet.id, text: null, characterId: 'character-1' });
    expect(marks()).toEqual([[given('combatant-1-1'), given('combatant-1-2')]]);
  });

  it('gives a rolled text as one own item with the results, and keeps the rolls after undo', async () => {
    vi.spyOn(dice, 'rollDice').mockReturnValueOnce(9).mockReturnValueOnce(7);
    const { user, inventoryOf } = await endFight();
    await user.click(line(gold).getByRole('button', { name: /^Roll/ }));

    await giveTo(user, gold, 'Bram');

    const undoButton = await undo('Bram received 16 gold pieces');
    expect(line(gold).getByText('Given to Bram: 16 gold pieces')).toBeInTheDocument();
    expect(inventoryOf('character-2')).toEqual({ 'own-1': { name: '16 gold pieces', quantity: 1 } });

    await user.click(undoButton);
    await waitFor(() => expect(line(gold).getByRole('checkbox')).not.toBeChecked());
    expect(line(gold).getByText('16 gold pieces')).toBeInTheDocument();
    expect(inventoryOf('character-2')).toEqual({});
  });

  it('shares equal items out, and checking off the rest leaves the recipient alone', async () => {
    const { user, marks, inventoryOf } = await endFight({ loot: [text('Silver key')] });
    const key = (fighterId: string, overrides: object = {}) => mark(fighterId, { text: 'Silver key', ...overrides });

    await user.click(line('Silver key').getByRole('button', { name: 'Give Silver key' }));
    const popover = within(await screen.findByRole('dialog', { name: 'Give Silver key to a character' }));
    await user.click(popover.getByRole('button', { name: 'One less' }));
    await user.click(popover.getByRole('button', { name: 'Bram' }));
    await undo('Bram received Silver key');
    expect(line('Silver key').getByRole('checkbox')).toHaveAttribute('aria-checked', 'mixed');

    await user.click(line('Silver key').getByRole('checkbox'));
    await waitFor(() =>
      expect(marks()).toEqual([[key('combatant-1-1', { characterId: 'character-2' })], [key('combatant-1-2')]]),
    );
    expect(line('Silver key').getByText('Given to Bram: 1')).toBeInTheDocument();
    expect(line('Silver key').getByText('Handed out: 1')).toBeInTheDocument();

    await user.click(line('Silver key').getByRole('checkbox'));
    expect(await screen.findByText('It stays in the inventory of Bram.')).toBeInTheDocument();
    expect(inventoryOf('character-2')).toEqual({ 'own-1': { name: 'Silver key', quantity: 1 } });
    await user.click(await undo('Silver key is open again'));
    expect(await line('Silver key').findByText('Given to Bram: 1')).toBeInTheDocument();
  });

  it('gives a text that only mentions dice as it is, without a roll', async () => {
    const dagger = 'Dagger (1d4 piercing)';
    const { user, inventoryOf, marks } = await endFight({ loot: [text(dagger)] });

    await giveTo(user, dagger, 'Aria');

    expect(await screen.findByText(`Aria received 2 \u00d7 ${dagger}`)).toBeInTheDocument();
    expect(JSON.stringify(inventoryOf('character-1'))).toContain(dagger);
    expect(marks()[0]).toEqual([
      mark('combatant-1-1', { text: dagger, characterId: 'character-1' }),
      mark('combatant-1-2', { text: dagger, characterId: 'character-1' }),
    ]);
  });

  it('never gives or reopens what another window has handed out', async () => {
    const { user, handOutElsewhere, sheets, marks } = await endFight({ loot: [text(gold, 1)] });
    handOutElsewhere(mark('combatant-1-1', { characterId: 'character-2' }));

    await giveTo(user, gold, 'Aria');
    expect(await screen.findByText('This loot was handed out in the meantime.')).toBeInTheDocument();
    expect(await section().findByText('Given to Bram: 1')).toBeInTheDocument();
    expect(sheets.calls).toEqual([]);
    expect(marks()).toEqual([]);
  });

  it('keeps the recipient of another window when a line is rolled', async () => {
    const { user, handOutElsewhere, marks } = await endFight({ loot: [text(gold, 1)] });
    handOutElsewhere(mark('combatant-1-1', { characterId: 'character-2' }));

    await user.click(line(gold).getByRole('button', { name: `Roll ${gold}: 2d6` }));

    expect(await section().findByText('Given to Bram: 1')).toBeInTheDocument();
    expect(marks()).toEqual([]);
  });

  it('takes the item out of the inventory again when the mark could not be saved', async () => {
    const { user, failures, sheets, inventoryOf } = await endFight();
    failures.set('markSessionFightLoot', 'The mark was refused.');

    await giveTo(user, 'Tide Amulet', 'Aria');

    expect(await screen.findByText('The mark was refused.')).toBeInTheDocument();
    expect(sheets.calls).toHaveLength(2);
    expect(inventoryOf('character-1')).toEqual({});
    expect(line('Tide Amulet').getByRole('checkbox')).not.toBeChecked();
    expect(screen.queryByText('Aria received Tide Amulet')).not.toBeInTheDocument();
  });

  it('marks nothing when the inventory could not be changed', async () => {
    const { user, sheets, marks } = await endFight();
    sheets.fail.set('changeCharacterPlay', 'The book is locked.');

    await giveTo(user, 'Tide Amulet', 'Aria');

    expect(await screen.findByText('The book is locked.')).toBeInTheDocument();
    expect(marks()).toEqual([]);
    expect(line('Tide Amulet').getByRole('checkbox')).not.toBeChecked();
  });

  it('never replaces starting equipment that it does not know', async () => {
    const { user, sheets } = await endFight({ play: {}, hasCalculation: false });

    await giveTo(user, 'Tide Amulet', 'Aria');

    expect(await screen.findByText(/The inventory of Aria is not ready yet/)).toBeInTheDocument();
    expect(sheets.calls).toEqual([]);
  });

  it('only offers to check off without an inventory', async () => {
    const { user } = await endFight({ loot: [text('Silver key')], campaign: { rulePlugin: null } });

    expect(section().getByText(/This rule system has no inventory/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Give/ })).not.toBeInTheDocument();
    await user.click(line('Silver key').getByRole('checkbox'));
    expect(line('Silver key').getByRole('checkbox')).toBeChecked();
  });

  it('shows the other loot when the loot of the NPC could not be loaded', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = await startFight();
    app.failing.add('lootSectionQuery');
    await app.user.click(screen.getByRole('button', { name: 'End fight' }));

    expect(await screen.findByText('This could not be loaded')).toBeInTheDocument();
    await waitFor(() => expect(itemsOf('Loot of this fight')).toEqual([gold, 'Tide Amulet']));
    silence.mockRestore();
  });
});

describe('SessionRunPage, loot during a fight', () => {
  it('shows what the defeated ones leave first, and keeps the view in the URL', async () => {
    const { user, router, container } = await startFight();
    const toggle = screen.getByRole('button', { name: 'Loot' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    clickOutsideAct(toggle);
    expect(router.state.location.search).toContain('loot=shown');
    await screen.findByRole('list', { name: 'Still carried' });
    expect(section().queryByRole('list', { name: 'From defeated opponents' })).not.toBeInTheDocument();

    await user.type(screen.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '10');
    await user.click(screen.getByRole('button', { name: 'Damage Harbour Guard 1' }));

    expect(
      section()
        .getAllByRole('heading')
        .map((heading) => heading.textContent),
    ).toEqual(['Loot', 'From defeated opponents', 'Still carried']);
    expect(itemsOf('From defeated opponents')).toEqual([gold, 'Tide Amulet']);
    expect(line(gold, 'Still carried').getByText('Harbour Guard 2')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(toggle);
    expect(router.state.location.search).not.toContain('loot');
    expect(screen.queryByRole('region', { name: 'Loot' })).not.toBeInTheDocument();
  });

  it('keeps a result from the fight and only rolls what is missing', async () => {
    vi.spyOn(dice, 'rollDice').mockReturnValueOnce(9).mockReturnValueOnce(4);
    const { user, marks } = await startFight({ loot: [text(gold)] });
    clickOutsideAct(screen.getByRole('button', { name: 'Loot' }));
    await screen.findByRole('list', { name: 'Still carried' });
    await user.type(screen.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '10');
    await user.click(screen.getByRole('button', { name: 'Damage Harbour Guard 1' }));
    await user.click(line(gold, 'From defeated opponents').getByRole('button', { name: `Roll ${gold}: 2d6` }));
    await user.click(screen.getByRole('button', { name: 'End fight' }));
    await screen.findByRole('list', { name: 'Loot of this fight' });

    expect(line(gold).getByText('Rolled for 1 of 2')).toBeInTheDocument();
    await user.click(line(gold).getByRole('button', { name: `Roll ${gold}: 2d6` }));

    expect(line(gold).getByText('13 gold pieces')).toBeInTheDocument();
    await waitFor(() => expect(marks()).toHaveLength(2));
    expect(marks()[1]).toEqual([mark('combatant-1-2', { rolls: [4], isHandedOut: false })]);
  });

  it('keeps what a removed opponent gave', async () => {
    const { user } = await startFight({ loot: [text('Silver key')] });
    clickOutsideAct(screen.getByRole('button', { name: 'Loot' }));
    await screen.findByRole('list', { name: 'Still carried' });
    await user.click(line('Silver key', 'Still carried').getByRole('checkbox'));

    await user.click(screen.getByRole('button', { name: 'Remove Harbour Guard 1 from the fight' }));

    expect(line('Silver key', 'From defeated opponents').getByText('Harbour Guard 1')).toBeInTheDocument();
    await waitFor(() => expect(section().getByText('2 of 3 handed out')).toBeInTheDocument());
  });

  it('says so when nobody carries anything', async () => {
    await startFight({ loot: [], vexLoot: [] });
    clickOutsideAct(screen.getByRole('button', { name: 'Loot' }));

    expect(await screen.findByText(/None of these opponents carries loot/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add it to the encounter.' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/encounters/encounter-1',
    );
  });
});
