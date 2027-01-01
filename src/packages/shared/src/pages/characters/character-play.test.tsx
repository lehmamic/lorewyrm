import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, typeInMarkdownEditor } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, DerivedStats, PluginBundle, RollDescription } from '@lorewyrm/plugin-api';

import type { PlayPatch } from '../../character-sheet/merge-patch';
import { Locale } from '../../i18n/locale';
import type { PackValues } from '../../rule-engine/pack-values';
import type { PluginHost } from '../../rule-engine/plugin-host';
import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  ownerFixture,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { stubElementWidth } from '../../test/stub-element-width';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const dnd = testBundleWithPackEntries('dnd-2024');
const hero: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 3,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }],
};
const stats: DerivedStats = {
  values: {
    level: 3,
    armorClass: 16,
    conModifier: 2,
    'hitDie.sides': 10,
    'experience.current': 900,
    'experience.next': 2700,
    'resistance.fire': 1,
  },
  resources: {
    hitPoints: { max: 28, recharge: 'long-rest' },
    hitDice: { max: 3, recharge: 'long-rest' },
    'spellSlots.level1': { max: 3, recharge: 'long-rest' },
    'class.surge': { max: 1, recharge: 'short-rest' },
  },
  entries: [{ id: 'dnd-2024:class:fighter' }],
  inventory: {
    mail: { name: 'Old Mail', quantity: 1, equipped: true, slot: 'armor' } as never,
    coat: { name: 'Coat', quantity: 1, equipped: false, slot: 'armor' } as never,
  },
};
const rolls: RollDescription[] = [
  {
    id: 'blade',
    type: 'attack',
    entry: 'dnd-2024:weapon:blade',
    label: 'Blade',
    text: '1d20+5',
    damage: [{ text: '1d8+3' }],
  } as RollDescription,
];
const locked = {
  __typename: 'LockedOption',
  entryId: 'dnd-2024:class:fighter',
  name: 'Fighter',
  books: ['Sample Handbook'],
  isChosen: true,
  isItem: false,
};

function setUp(
  overrides: Partial<CharacterFixture> = {},
  play: CharacterPlay = {},
  host: Partial<PluginHost> = {
    deriveStats: vi.fn(() => Promise.resolve(stats)),
    describeRolls: vi.fn(() => Promise.resolve(rolls)),
  },
  search = '',
  compendium: EntryFixture[] = [],
  bundle = dnd,
  { packValues, locale }: { packValues?: PackValues; locale?: Locale } = {},
) {
  const rulePlugin = rulePluginFixture(bundle, packValues);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(hero),
      draft: null,
      play: JSON.stringify(play),
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: dnd.manifest.version,
        stats: JSON.stringify(stats),
        rolls: JSON.stringify(rolls),
      },
      rulePlugin,
      ...overrides,
    }),
  ];
  const { onMutation, calls, fail } = createCharacterMutations(characters, hero, rulePlugin);
  const app = renderApp({
    path: `${path}${search}`,
    locale,
    createPluginHost: () => createTestPluginHost([], host),
    fetchGraphQL: createFixtureApi({
      compendium,
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
          rulePlugin,
          characters,
        }),
      ],
      onMutation,
    }),
  });
  const patches = () =>
    calls
      .filter(({ name }) => name === 'changeCharacterPlay')
      .map(({ input }) => JSON.parse(input.patch!) as PlayPatch);
  return { ...app, user: userEvent.setup(), calls, fail, patches, host, characters };
}

type User = ReturnType<typeof userEvent.setup>;

async function enter(user: User, amount: string, button: string) {
  await user.type(await screen.findByRole('spinbutton', { name: 'Amount' }), amount);
  await user.click(screen.getByRole('button', { name: button }));
}

describe('The attributes tab in the address', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const selected = () => screen.getByRole('tab', { selected: true }).textContent;

  it('is written there, survives a reload and going back', async () => {
    stubElementWidth(390);
    const { user, router, unmount } = setUp();
    await user.click(await screen.findByRole('tab', { name: 'Attributes' }));
    expect(router.state.location.search).toBe('?tab=_start');

    await user.click(screen.getByRole('tab', { name: 'Actions' }));
    expect(router.state.location.search).toBe('');
    await act(() => router.navigate(-1));
    expect(selected()).toBe('Attributes');

    unmount();
    setUp({}, {}, undefined, '?tab=_start');
    expect(await screen.findByRole('tab', { name: 'Attributes' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the first tab of the plugin on a wide sheet and leaves the address alone', async () => {
    const sheet = stubElementWidth(1200);
    const { router } = setUp({}, {}, undefined, '?tab=_start');

    expect(await screen.findByRole('tab', { name: 'Actions' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'Attributes' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=_start');

    sheet.resize(390);
    expect(selected()).toBe('Attributes');
    expect(router.state.location.search).toBe('?tab=_start');
  });

  it('opens a tab of the plugin at both widths', async () => {
    const sheet = stubElementWidth(390);
    setUp({}, {}, undefined, '?tab=inventory');
    expect(await screen.findByRole('tab', { name: 'Inventory' })).toHaveAttribute('aria-selected', 'true');

    sheet.resize(1200);
    expect(selected()).toBe('Inventory');
  });
});

describe('Playing a character', () => {
  it('stays on the tab after going back when the tab left gets the focus again', async () => {
    const { user, router } = setUp({}, {}, undefined, '?tab=inventory');
    await user.click(await screen.findByRole('tab', { name: 'Actions' }));
    await act(() => router.navigate(-1));

    const left = screen.getByRole('tab', { name: 'Actions' });
    act(() => left.blur());
    act(() => left.focus());

    expect(router.state.location.search).toBe('?tab=inventory');
  });

  it('shows the first tab for an unknown one', async () => {
    setUp({}, {}, undefined, '?tab=nothing');

    expect(await screen.findByRole('tab', { name: 'Actions' })).toHaveAttribute('aria-selected', 'true');
  });

  it('takes damage from temporary hit points first and heals up to the maximum', async () => {
    const { container, user, patches } = setUp({}, { values: { 'hitPoints.temp': 5 } });
    const bar = await screen.findByRole('progressbar', { name: 'Hit Points' });
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28, 5 temporary');
    await expectNoAxeViolations(container);

    await enter(user, '12', 'Damage');
    expect(bar).toHaveAttribute('aria-valuetext', '21 of 28');
    await enter(user, '50', 'Heal');
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28');
    await waitFor(() =>
      expect(patches()).toEqual([
        { used: { hitPoints: 7 }, values: { 'hitPoints.temp': null } },
        { used: { hitPoints: null }, values: { 'hitPoints.temp': null } },
      ]),
    );
  });

  it('computes a change on what was saved since the sheet was opened', async () => {
    const { user, patches, characters } = setUp();
    await screen.findByRole('progressbar', { name: 'Hit Points' });
    characters[0] = { ...characters[0]!, play: JSON.stringify({ values: { 'hitPoints.temp': 9 } }) };

    await enter(user, '4', 'Damage');

    await waitFor(() => expect(patches()).toEqual([{ used: { hitPoints: null }, values: { 'hitPoints.temp': 5 } }]));
  });

  it('suggests the higher temporary hit points and takes the lower ones only on request', async () => {
    const { user } = setUp({}, { values: { 'hitPoints.temp': 5 } });
    const bar = await screen.findByRole('progressbar', { name: 'Hit Points' });
    const amount = () => screen.getByRole('spinbutton', { name: 'Amount' });
    const choice = () => screen.queryByRole('group', { name: 'Temporary hit points' });

    await enter(user, '3', 'Set temporary');
    expect(screen.getByRole('button', { name: 'Use 5' })).toHaveFocus();
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28, 5 temporary');
    await user.click(screen.getByRole('button', { name: 'Use 5' }));
    expect(choice()).not.toBeInTheDocument();
    expect(amount()).toHaveFocus();
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28, 5 temporary');

    await enter(user, '3', 'Set temporary');
    await user.click(screen.getByRole('button', { name: 'Use 3' }));
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28, 3 temporary');

    await enter(user, '2', 'Set temporary');
    await user.click(screen.getByRole('button', { name: 'Damage' }));
    expect(choice()).not.toBeInTheDocument();
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28, 1 temporary');

    await enter(user, '0', 'Set temporary');
    expect(bar).toHaveAttribute('aria-valuetext', '28 of 28');
  });

  it('asks for the amount when there is none', async () => {
    const { user, calls } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Damage' }));

    expect(screen.getByRole('spinbutton', { name: 'Amount' })).toHaveFocus();
    expect(calls).toEqual([]);
  });

  it('takes a change back and says why when the server refuses it', async () => {
    const { user, fail } = setUp();
    fail.set('changeCharacterPlay', 'The server refuses this.');

    await enter(user, '4', 'Damage');

    expect(await screen.findByText('The server refuses this.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Hit Points' })).toHaveAttribute('aria-valuetext', '28 of 28');
  });

  it('ticks off spell slots, toggles inspiration and adds experience', async () => {
    const groups = [
      { id: 'level-1', label: { en: 'Level 1' }, resources: ['spellSlots.level1'] },
    ] as DerivedStats['groups'];
    const entries = [...stats.entries!, { id: 'dnd-2024:spell:bless', roles: ['prepared'], group: 'level-1' }];
    const caster = { ...stats, groups, entries } as DerivedStats;
    const { container, user, patches } = setUp(
      {},
      { values: { experience: 2600 } },
      {
        deriveStats: () => Promise.resolve(caster),
        describeRolls: () => Promise.resolve(rolls),
      },
    );

    await user.click(await screen.findByRole('button', { name: 'Heroic Inspiration', pressed: false }));
    await user.click(screen.getByRole('button', { name: 'Add experience' }));
    await user.type(await screen.findByRole('spinbutton', { name: 'Experience Points' }), '150');
    await user.tab();
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Enough for the next level.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Spells' }));
    const slots = screen.getByRole('group', { name: /^Level 1.*3 of 3 left/ });
    await user.click(within(slots).getAllByRole('checkbox')[0]!);
    expect(await screen.findByRole('group', { name: /^Level 1.*2 of 3 left/ })).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await waitFor(() =>
      expect(patches()).toEqual([
        { values: { heroicInspiration: 1 } },
        { values: { experience: 2750 } },
        { used: { 'spellSlots.level1': 1 } },
      ]),
    );
  });

  it('adds, raises and removes conditions', async () => {
    const { user, patches } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Add a condition' }));
    await user.click(await screen.findByRole('button', { name: 'Exhaustion' }));
    await user.click(await screen.findByRole('button', { name: 'Raise Exhaustion' }));
    expect(await screen.findByText('Exhaustion 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Exhaustion' }));

    await waitFor(() => expect(patches().map(({ conditions }) => Object.values(conditions!)[0])).toEqual([1, 2, null]));
    expect(screen.queryByText('Exhaustion 2')).not.toBeInTheDocument();
  });

  it('overrides a calculated value and goes back to it', async () => {
    const { user, patches } = setUp({}, { overrides: { armorClass: 16 } });

    const overview = await screen.findByRole('region', { name: 'Overview' });
    expect(overview).toHaveTextContent('Changed by hand');
    await user.click(within(overview).getByRole('button', { name: 'Change Armor Class' }));
    await user.click(await screen.findByRole('button', { name: 'Use the calculated value' }));

    await waitFor(() => expect(patches()).toEqual([{ overrides: { armorClass: null } }]));
    expect(overview).not.toHaveTextContent('Changed by hand');
  });

  it('shows a value in the units of the user but edits and saves the original', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    const withSpeed = { ...stats, values: { ...stats.values, 'speed.walk': 30 } };
    const { user, patches } = setUp(
      {},
      {},
      {
        deriveStats: vi.fn(() => Promise.resolve(withSpeed)),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
    );

    const overview = await screen.findByRole('region', { name: 'Overview' });
    expect(within(overview).getByText('Speed (m)')).toBeInTheDocument();
    await user.click(within(overview).getByRole('button', { name: 'Change Speed (ft.)' }));
    const input = await screen.findByRole('spinbutton', { name: 'Speed (ft.)' });
    expect(input).toHaveValue('30');
    await user.clear(input);
    await user.type(input, '40');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(patches()).toEqual([{ overrides: { 'speed.walk': 40 } }]));
  });

  const partial: DerivedStats = {
    ...stats,
    resources: {
      ...stats.resources,
      hitDice: { max: 3, recharges: [{ rest: 'long-rest', amount: 2 }] },
      'spellSlots.level1': {
        max: 3,
        recharges: [
          { rest: 'short-rest', amount: 1 },
          { rest: 'long-rest', amount: 'all' },
        ],
      },
    },
  };
  const setUpPartial = (play: CharacterPlay, derived = partial, bundle = dnd) =>
    setUp(
      {
        calculation: {
          __typename: 'CharacterCalculation',
          pluginVersion: dnd.manifest.version,
          stats: JSON.stringify(derived),
          rolls: JSON.stringify(rolls),
        },
      },
      play,
      { deriveStats: () => Promise.resolve(derived), describeRolls: () => Promise.resolve(rolls) },
      '',
      [],
      bundle,
    );
  const returned = (dialog: HTMLElement, list = 'You get back') =>
    within(within(dialog).getByRole('region', { name: list }))
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]);

  it('shows what a rest gives back before it, and gives exactly that back with undo', async () => {
    const before = { used: { hitDice: 1, hitPoints: 5 } };
    const { container, user, calls, characters } = setUpPartial(before);
    const stored = () => JSON.parse(characters[0]!.play!) as CharacterPlay;

    await user.click(await screen.findByRole('button', { name: 'Long rest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Long rest' });
    expect(returned(dialog)).toEqual([
      ['Hit Points', '5'],
      ['Hit Dice', '1'],
    ]);
    expect(within(dialog).queryByRole('spinbutton')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls).toEqual([]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Long rest' })).toHaveFocus());

    await user.click(screen.getByRole('button', { name: 'Long rest' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Rest' }));
    const undo = await screen.findByRole('button', { name: /Undo/ });
    await waitFor(() => expect(stored().used ?? {}).toEqual({}));
    await user.click(undo);
    await waitFor(() => expect(stored()).toEqual(before));
  });

  it('lists what comes back with the chosen dice and gives it back after the roll', async () => {
    const before = { used: { hitPoints: 20, 'spellSlots.level1': 3 } };
    const { container, user, characters } = setUpPartial(before);
    const stored = () => JSON.parse(characters[0]!.play!) as CharacterPlay;

    await user.click(await screen.findByRole('button', { name: 'Short rest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Short rest' });
    expect(returned(dialog)).toEqual([['Level 1 Slots', '1']]);
    await user.click(within(dialog).getByRole('button', { name: 'More' }));
    await expectNoAxeViolations(container);
    await user.click(within(dialog).getByRole('button', { name: 'Roll and rest' }));

    const undo = await screen.findByRole('button', { name: /Undo/ });
    await waitFor(() => expect(stored().used).toMatchObject({ hitDice: 1, 'spellSlots.level1': 2 }));
    expect(stored().used!.hitPoints).toBeLessThanOrEqual(17);
    await user.click(undo);
    await waitFor(() => expect(stored()).toEqual(before));
  });

  it('lists the marks that a rest removes apart from what it gives back', async () => {
    const resources = {
      ...partial.resources,
      'deathSaves.failures': { max: 3, recharges: [{ rest: 'long-rest', amount: 1 }] },
    };
    const used = { hitPoints: 5, 'deathSaves.failures': 2 };
    const { container, user } = setUpPartial({ used }, { ...partial, resources });

    await user.click(await screen.findByRole('button', { name: 'Long rest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Long rest' });

    expect(returned(dialog)).toEqual([['Hit Points', '5']]);
    expect(returned(dialog, 'Marks removed')).toEqual([[expect.any(String), '1']]);
    await expectNoAxeViolations(container);
  });

  it('shows no list without rows when a rest only removes marks', async () => {
    const resources = { 'deathSaves.failures': { max: 3, recharges: [{ rest: 'long-rest', amount: 1 }] } };
    const { user } = setUpPartial({ used: { 'deathSaves.failures': 2 } }, { ...partial, resources });

    await user.click(await screen.findByRole('button', { name: 'Long rest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Long rest' });

    expect(within(dialog).getAllByRole('region')).toHaveLength(1);
    expect(returned(dialog, 'Marks removed')).toHaveLength(1);
  });

  it('counts no dice in the list when they have no sides', async () => {
    const values = { ...partial.values, 'hitDie.sides': 0 };
    const resources = { ...partial.resources, hitDice: { max: 3, recharges: [{ rest: 'short-rest', amount: 1 }] } };
    const { user } = setUpPartial({}, { ...partial, values, resources });

    await user.click(await screen.findByRole('button', { name: 'Short rest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Short rest' });
    await user.click(within(dialog).getByRole('button', { name: 'More' }));

    expect(within(dialog).getByRole('spinbutton')).toHaveValue('1');
    expect(within(dialog).queryByRole('region', { name: 'You get back' })).not.toBeInTheDocument();
  });

  describe('a rest that spends several kinds of dice', () => {
    const kinds = ['d6', 'd8', 'd10'];
    const [short, ...others] = dnd.pack.sheet!.rests!;
    const { spend, ...withoutSpend } = short!;
    const spends = kinds.map((die) => ({ ...spend!, resource: `hitDice.${die}`, sides: `hitDie.${die}` }));
    const bundle = {
      ...dnd,
      pack: {
        ...dnd.pack,
        values: {
          ...dnd.pack.values,
          ...Object.fromEntries(kinds.map((die) => [`hitDice.${die}`, { label: { en: `Hit Dice ${die}` } }])),
        },
        sheet: { ...dnd.pack.sheet!, rests: [{ ...withoutSpend, spends }, ...others] },
      },
    };
    const mixed: DerivedStats = {
      ...stats,
      values: { ...stats.values, 'hitDie.d8': 8, 'hitDie.d10': 10 },
      resources: { hitPoints: { max: 40 }, 'hitDice.d8': { max: 3 }, 'hitDice.d10': { max: 2 } },
    };

    it('spends each kind on its own, names the rolls and takes all of it back with undo', async () => {
      const before = { used: { hitPoints: 38, 'hitDice.d8': 1 } };
      const { container, user, characters } = setUpPartial(before, mixed, bundle);
      const stored = () => JSON.parse(characters[0]!.play!) as CharacterPlay;

      await user.click(await screen.findByRole('button', { name: 'Short rest' }));
      const dialog = await screen.findByRole('dialog', { name: 'Short rest' });
      expect(within(dialog).getAllByRole('spinbutton')).toHaveLength(2);
      expect(within(dialog).getByRole('spinbutton', { name: 'Hit Dice d8 to spend' })).toHaveAccessibleDescription(
        '2 left, d8 each',
      );
      expect(within(dialog).getByRole('button', { name: 'Rest' })).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'More: Hit Dice d8' }));
      await user.type(within(dialog).getByRole('spinbutton', { name: 'Hit Dice d10 to spend' }), '{End}');
      await expectNoAxeViolations(container);
      await user.click(within(dialog).getByRole('button', { name: 'Roll and rest' }));

      expect(await screen.findByText(/^Rolled d8: \d+ · d10: \d+, \d+, restored \d+\.$/)).toBeInTheDocument();
      await waitFor(() => expect(stored().used).toMatchObject({ 'hitDice.d8': 2, 'hitDice.d10': 2 }));
      await user.click(screen.getByRole('button', { name: /Undo/ }));
      await waitFor(() => expect(stored()).toEqual(before));
    });

    it('takes the rest at once when the character has none of the dice', async () => {
      const { user } = setUpPartial({}, { ...mixed, resources: { hitPoints: { max: 40 } } }, bundle);

      await user.click(await screen.findByRole('button', { name: 'Short rest' }));

      const undo = await screen.findByRole('button', { name: /Undo/ });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await user.click(undo);
    });
  });

  it('focuses the button of the rest after its dialog, also when the command bar started it', async () => {
    const { user } = setUpPartial({ used: { hitDice: 1 } });
    await screen.findByRole('button', { name: 'Long rest' });

    await user.keyboard('{Control>}p{/Control}');
    await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Long rest');
    await user.click(await screen.findByRole('option', { name: /Long rest/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Long rest' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Long rest' })).toHaveFocus());
  });

  it('takes a rest that only gives back in full with one click', async () => {
    const { user, patches } = setUp({}, { used: { hitDice: 2, 'spellSlots.level1': 3 } });

    await user.click(await screen.findByRole('button', { name: 'Long rest' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(patches()).toEqual([{ used: { hitDice: null, 'spellSlots.level1': null } }]));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));
  });

  it('keeps one piece per slot equipped and removes an item with undo', async () => {
    const { user, characters, container } = setUp();
    const inventory = () => (JSON.parse(characters[0]!.play!) as CharacterPlay).inventory;

    await user.click(await screen.findByRole('tab', { name: 'Inventory' }));
    await user.click(screen.getByRole('switch', { name: 'Equip Coat' }));
    await waitFor(() =>
      expect(inventory()).toEqual({
        mail: { name: 'Old Mail', quantity: 1, equipped: false },
        coat: { name: 'Coat', quantity: 1, equipped: true },
      }),
    );
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Remove Coat' }));
    await waitFor(() => expect(inventory()).not.toHaveProperty('coat'));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(inventory()).toHaveProperty('coat'));
  });

  it('names the rarity of an item from the rules, not of an own one', async () => {
    const armor = { entry: 'dnd-2024:magic-item:adamantine-armor', quantity: 1 };
    const { user, container } = setUp({}, { inventory: { armor, coin: { name: 'Lucky coin', quantity: 1 } } });

    await user.click(await screen.findByRole('tab', { name: 'Inventory' }));

    const item = (await screen.findByText('Adamantine Armor')).closest('tr')!;
    expect(within(item).getByText('Uncommon')).toBeInTheDocument();
    expect(within(item).getByRole('button', { name: 'Remove Adamantine Armor' })).toBeInTheDocument();
    expect(screen.getAllByText('Uncommon')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('adds an item of its own', async () => {
    const { user, characters } = setUp();

    await user.click(await screen.findByRole('tab', { name: 'Inventory' }));
    await user.type(screen.getByRole('textbox', { name: 'Name of your own item' }), 'Lucky coin');
    await user.click(screen.getByRole('button', { name: 'Add your own item' }));

    expect(await screen.findByText('Lucky coin')).toBeInTheDocument();
    await waitFor(() => expect(characters[0]!.play).toContain('"own-1":{"name":"Lucky coin","quantity":1}'));
  });

  it('writes notes', async () => {
    const { user, patches } = setUp();

    await user.click(await screen.findByRole('tab', { name: 'Notes' }));
    await user.click(screen.getByRole('button', { name: 'Add notes' }));
    typeInMarkdownEditor(screen.getByRole('textbox', { name: 'General' }), 'Owes the smith');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Owes the smith')).toBeInTheDocument();
    await user.click(await findUndoButton());
    await waitFor(() => expect(patches()).toEqual([{ notes: 'Owes the smith' }, { notes: null }]));
    await waitFor(() => expect(screen.queryByText('Owes the smith')).not.toBeInTheDocument());
  });

  it('shows the sheet of someone else without controls', async () => {
    setUp({ viewerCanEdit: false });

    expect(await screen.findByRole('progressbar', { name: 'Hit Points' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Damage' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Short rest' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a condition' })).not.toBeInTheDocument();
  });

  it('asks the server to calculate values that are missing or from another plugin version', async () => {
    const { calls } = setUp({ calculation: null, isCalculationOutdated: true });

    await waitFor(() => expect(calls).toEqual([{ name: 'refreshCharacterCalculation', input: { id: 'character-1' } }]));
  });

  it('leaves the calculation of a newer plugin than the client runs alone', async () => {
    const calculation = {
      __typename: 'CharacterCalculation',
      pluginVersion: '99.0.0',
      stats: JSON.stringify(stats),
      rolls: JSON.stringify(rolls),
    };
    const { calls } = setUp({ calculation });

    expect(await screen.findByRole('progressbar', { name: 'Hit Points' })).toBeInTheDocument();
    expect(calls).toEqual([]);
  });
});

describe('The character of a fellow player', () => {
  const fellow = {
    owner: ownerFixture('user-2', 'Ada'),
    viewerIsOwner: false,
    viewerCanEdit: false,
  };

  it('shows the whole sheet and nothing that changes or rolls', async () => {
    const { container, calls } = setUp(fellow, { used: { hitPoints: 5 } });

    expect(await screen.findByText('Played by Ada')).toBeVisible();
    const sheet = await screen.findByRole('region', { name: 'Overview' });
    expect(sheet).toHaveTextContent(/Armor Class\D*16/);
    expect(container).toHaveTextContent(/23\D*28/);
    for (const name of [/^Actions for/, /^Roll/, /rest$/, /^Change/, /^Add/, 'Damage', 'Level up']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);
  });

  it.each([
    ['prints the own character', {}, 1],
    ['does not print the one of a fellow player', fellow, 0],
  ])('%s from the command bar', async (_, overrides, commands) => {
    const { user } = setUp(overrides);
    await screen.findByRole('region', { name: 'Overview' });

    await user.keyboard('{Control>}p{/Control}');
    await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Copy link');
    expect(await screen.findByRole('option', { name: /Copy link/ })).toBeVisible();
    await user.clear(screen.getByRole('combobox'));
    await user.keyboard('Print');

    await waitFor(() => expect(screen.queryByRole('option', { name: /Copy link/ })).not.toBeInTheDocument());
    expect(screen.queryAllByRole('option', { name: /Print character sheet/ })).toHaveLength(commands);
  });

  it('keeps the values of the player while they are outdated and does not calculate them again', async () => {
    const deriveStats = vi.fn(() => Promise.resolve({ ...stats, values: { ...stats.values, armorClass: 99 } }));
    const { container, calls } = setUp({ ...fellow, isCalculationOutdated: true }, {}, { deriveStats });

    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent('16');
    expect(container).not.toHaveTextContent('99');
    expect(calls).toEqual([]);
  });

  it('says that the values are out of date', async () => {
    const { container } = setUp({ ...fellow, isCalculationOutdated: true });

    const notice = (await screen.findByText('These values are out of date')).closest('[role=status]');
    expect(notice).toHaveTextContent('numbers such as hit points can be wrong');
    await expectNoAxeViolations(container);
  });

  it.each([
    ['the values are current', fellow],
    ['nothing is stored, so the app calculates', { ...fellow, calculation: null, isCalculationOutdated: true }],
    ['the viewer may edit and calculates', { isCalculationOutdated: true }],
  ])('does not call the values out of date when %s', async (_, overrides) => {
    setUp(overrides);

    expect(await screen.findByRole('region', { name: 'Overview' })).toBeVisible();
    expect(screen.queryByText('These values are out of date')).not.toBeInTheDocument();
  });

  it('does not tell how to unlock an option or to end a hold', async () => {
    const { container } = setUp({
      ...fellow,
      lockedOptions: [locked],
      migrationHold: { __typename: 'MigrationHold', reason: 'FAILED', targetVersion: '2.0.0', missingEntries: [] },
    });

    expect(await screen.findByRole('region', { name: 'Overview' })).toBeVisible();
    expect(container).not.toHaveTextContent('Some options of this character are not available here');
    expect(screen.queryByRole('status', { name: /version/ })).not.toBeInTheDocument();
  });
});

describe('Uses that only a content pack names', () => {
  const sheet = dnd.pack.sheet!;
  const withAllUses: PluginBundle = {
    ...dnd,
    pack: {
      ...dnd.pack,
      sheet: {
        ...sheet,
        sections: [
          ...sheet.sections,
          {
            id: 'all-uses',
            label: { en: 'All uses' },
            fields: [{ id: 'all-uses', widget: 'resource-list', bind: 'resources', except: ['hitPoints', 'hitDice'] }],
          },
        ],
      },
    },
  };
  const packValues: PackValues = {
    'class.surge': { label: { en: 'Harbor Surge', de: 'Hafenwelle' } },
    hitDice: { label: { en: 'Tide Dice', de: 'Gezeitenwürfel' } },
  };

  it.each([
    [Locale.English, 'Harbor Surge', 'Hit Dice', 'use 1', 'Short rest', 'You get back'],
    [Locale.German, 'Hafenwelle', 'Trefferwürfel', 'Anwendung 1', 'Kurze Rast', 'Du bekommst zurück'],
  ])(
    'shows their names on the sheet and in the rest dialog in %s, and the names of the plugin first',
    async (locale, surge, hitDice, use, rest, returned) => {
      const derived: DerivedStats = {
        ...stats,
        resources: { ...stats.resources, 'class.surge': { max: 2, recharges: [{ rest: 'short-rest', amount: 1 }] } },
      };
      const calculation = {
        __typename: 'CharacterCalculation' as const,
        pluginVersion: dnd.manifest.version,
        stats: JSON.stringify(derived),
        rolls: JSON.stringify(rolls),
      };
      const host = { deriveStats: () => Promise.resolve(derived), describeRolls: () => Promise.resolve(rolls) };
      const { user } = setUp({ calculation }, { used: { 'class.surge': 2 } }, host, '', [], withAllUses, {
        packValues,
        locale,
      });

      expect(await screen.findByRole('checkbox', { name: `${surge}: ${use}` })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: `${hitDice}: ${use}` })).toBeInTheDocument();
      expect(screen.queryByText(/class\.surge|Tide Dice|Gezeitenwürfel/)).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: rest }));
      const list = within(await screen.findByRole('dialog', { name: rest })).getByRole('region', { name: returned });
      expect(within(list).getByRole('term')).toHaveTextContent(surge);
    },
  );
});

describe('A character whose rules the client cannot run', () => {
  const needsUpdate = { rulePlugin: null, rulePluginNeedsClientUpdate: true, isCalculationOutdated: true };
  const hint = 'Reload the page to use this rule system';

  it('shows the hint and the stored values instead of the sheet', async () => {
    const { container, calls } = setUp(needsUpdate, { used: { hitPoints: 7 } });

    expect(await screen.findByText(hint)).toBeInTheDocument();
    const values = screen.getByRole('region', { name: 'Saved values' });
    await waitFor(() => expect(values).toHaveTextContent(/Armor Class\s*16/));
    expect(screen.getByRole('region', { name: 'Saved resources' })).toHaveTextContent(/Hit Points\s*21 of 28/);
    expect(screen.getByRole('region', { name: 'Saved rolls' })).toHaveTextContent('1d20+5 · 1d8+3');
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Level up' })).not.toBeInTheDocument();
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);
  });

  it('shows the names of content packs with the stored values', async () => {
    const rulePlugin = rulePluginFixture(dnd, { 'class.surge': { label: { en: 'Harbor Surge' } } });
    const app = createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
          rulePlugin,
          characters: [
            characterFixture({
              ...needsUpdate,
              name: 'Aria',
              status: 'ACTIVE',
              state: JSON.stringify(hero),
              draft: null,
              calculation: {
                __typename: 'CharacterCalculation',
                pluginVersion: dnd.manifest.version,
                stats: JSON.stringify(stats),
                rolls: JSON.stringify(rolls),
              },
            }),
          ],
        }),
      ],
      onQuery: (name) => (name === 'usePluginSourceQuery' ? { rulePlugin } : {}),
    });
    renderApp({ path, fetchGraphQL: app });

    const saved = await screen.findByRole('region', { name: 'Saved resources' });
    await waitFor(() => expect(saved).toHaveTextContent(/Harbor Surge\s*1 of 1/));
  });

  it('shows the keys when the version of the calculation is gone', async () => {
    setUp({
      ...needsUpdate,
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: '99.0.0',
        stats: JSON.stringify(stats),
        rolls: null,
      },
    });

    expect(await screen.findByRole('region', { name: 'Saved values' })).toHaveTextContent(/armorClass\s*16/);
    expect(screen.queryByRole('region', { name: 'Saved rolls' })).not.toBeInTheDocument();
  });

  it.each([
    { name: 'with a calculation', overrides: {} },
    { name: 'without a calculation', overrides: { calculation: null } },
  ])('shows what was entered while playing $name', async ({ overrides }) => {
    const play: CharacterPlay = {
      values: { 'hitPoints.temp': 5 },
      conditions: { 'dnd-2024:condition:tired': 2, 'dnd-2024:condition:gone': 1 },
      inventory: {
        rope: { name: 'Silk Rope', quantity: 2, note: 'Borrowed from Vex' },
        lamp: { entry: 'dnd-2024:gear:lamp', quantity: 1, equipped: true },
      },
      notes: 'Owes **Vex** 20 gold',
      noteGroups: { debtors: 'The **miller**', 'old-allies': 'Mira' },
    };
    const [first, ...others] = dnd.pack.sheet!.sections;
    const debtors = { id: 'debtors', widget: 'notes' as const, bind: 'notes.debtors', label: { en: 'Debtors' } };
    const sections = [{ ...first!, fields: [...first!.fields, debtors] as typeof first.fields }, ...others];
    const bundle = { ...dnd, pack: { ...dnd.pack, sheet: { ...dnd.pack.sheet!, sections } } };
    const { container } = setUp(
      { ...needsUpdate, ...overrides },
      play,
      undefined,
      '',
      [
        entryFixture({ id: 'dnd-2024:condition:tired', type: 'condition', name: 'Tired', data: null }),
        entryFixture({ id: 'dnd-2024:gear:lamp', type: 'gear', name: 'Brass Lamp', data: null }),
      ],
      bundle,
    );

    expect(await screen.findByText(hint)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Saved notes' })).toHaveTextContent('Owes Vex 20 gold');
    // The label comes with the pack of the calculation, which a character without one does not have
    const debtorsName = 'calculation' in overrides ? 'debtors' : 'Debtors';
    expect(await screen.findByRole('region', { name: debtorsName })).toHaveTextContent('The miller');
    expect(screen.getByRole('region', { name: 'old-allies' })).toHaveTextContent('Mira');
    expect(screen.getByRole('region', { name: 'Saved tracked values' })).toHaveTextContent(/\D5$/);
    const inventory = screen.getByRole('region', { name: 'Saved inventory' });
    expect(inventory).toHaveTextContent(/Silk Rope\s*×2 · Borrowed from Vex/);
    await waitFor(() => expect(inventory).toHaveTextContent(/Brass Lamp\s*×1 · Equipped/));
    const conditions = screen.getByRole('region', { name: 'Saved conditions' });
    expect(conditions).toHaveTextContent('Tired 2');
    expect(conditions).toHaveTextContent('dnd-2024:condition:gone');
    await expectNoAxeViolations(container);
  });

  it('names the states of a saved item as the rule system does, else by their id', async () => {
    const itemState = { id: 'bonded', label: { en: 'Bonded' }, title: { en: 'Bonds' } };
    const sections = dnd.pack.sheet!.sections.map((section) => ({
      ...section,
      fields: section.fields?.map((field) => (field.widget === 'inventory' ? { ...field, itemState } : field)),
    }));
    const bundle = { ...dnd, pack: { ...dnd.pack, sheet: { ...dnd.pack.sheet!, sections } } };
    const lamp = { entry: 'dnd-2024:gear:lamp', quantity: 1, states: { bonded: true, lit: true, hidden: false } };
    setUp(needsUpdate, { inventory: { lamp } }, undefined, '', [], bundle);

    const inventory = await screen.findByRole('region', { name: 'Saved inventory' });

    await waitFor(() => expect(inventory).toHaveTextContent(/×1 · Bonded · lit$/));
  });

  it('shows only the hint without a calculation', async () => {
    setUp({ ...needsUpdate, calculation: null });

    expect(await screen.findByText(hint)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /^Saved/ })).not.toBeInTheDocument();
  });
});

// The head of the page moves into the sheet, so its buttons are built anew once the sheet is calculated.
const sheetIsShown = () => screen.findByRole('region', { name: 'Overview' });

describe('A character with a locked option', () => {
  it('shows the stored values, keeps hit points editable and locks the level-up', async () => {
    const { container, user, host, patches, calls } = setUp({ lockedOptions: [locked] });

    expect(await screen.findByText('Fighter from Sample Handbook')).toBeInTheDocument();
    expect(await sheetIsShown()).toHaveTextContent(/Armor Class\D*16/);
    expect(screen.getByRole('button', { name: 'Level up' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Change Armor Class' })).not.toBeInTheDocument();
    expect(host.deriveStats).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);

    await enter(user, '3', 'Damage');
    await waitFor(() => expect(patches()).toHaveLength(1));
    await user.click(screen.getByRole('tab', { name: 'Inventory' }));
    expect(screen.getByRole('switch', { name: 'Equip Coat' })).toBeDisabled();
  });

  it('starts replacing the option', async () => {
    const { user, calls, router } = setUp({ lockedOptions: [locked] });

    await user.click(await screen.findByRole('button', { name: 'Replace option' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/workflow`));
    expect(calls[0]?.input).toEqual({ id: 'character-1', workflowId: 'change-choices' });
  });

  it('unlocks the level-up as soon as the locked item is removed', async () => {
    const item = {
      ...locked,
      entryId: 'dnd-2024:armor:reed-mail',
      name: 'Reed Mail',
      isChosen: false,
      isItem: true,
    };
    const { container, user, fail } = setUp(
      { lockedOptions: [item] },
      { inventory: { mail: { name: 'Old Mail', quantity: 1 }, reed: { entry: item.entryId, quantity: 1 } } },
    );

    expect(await screen.findByText('Reed Mail from Sample Handbook')).toBeInTheDocument();
    expect(screen.getByText(/or the item is removed from the inventory/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Replace option' })).not.toBeInTheDocument();
    await sheetIsShown();
    expect(screen.getByRole('button', { name: 'Level up' })).toBeDisabled();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Inventory' }));
    await user.click(screen.getByRole('button', { name: 'Remove dnd-2024:armor:reed-mail' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Level up' })).toBeEnabled());
    expect(screen.queryByText('Reed Mail from Sample Handbook')).not.toBeInTheDocument();

    fail.set('changeCharacterPlay', 'Reed Mail is not available.');
    await user.click(await screen.findByRole('button', { name: /Undo/ }));
    expect(await screen.findByText('Reed Mail is not available.')).toBeInTheDocument();
  });

  it('names the option to replace and the item to remove', async () => {
    const item = { ...locked, entryId: 'dnd-2024:armor:reed-mail', name: 'Reed Mail', isChosen: false, isItem: true };
    setUp({ lockedOptions: [locked, item] });

    expect(await screen.findByText('Fighter from Sample Handbook')).toBeInTheDocument();
    expect(screen.getByText('Reed Mail from Sample Handbook')).toBeInTheDocument();
    expect(screen.getByText(/the option is replaced and the missing item is removed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Replace option' })).toBeInTheDocument();
  });

  it('only informs when the option came with another one', async () => {
    setUp({ lockedOptions: [{ ...locked, isChosen: false }] });

    expect(await screen.findByText('Fighter from Sample Handbook')).toBeInTheDocument();
    await sheetIsShown();
    expect(await screen.findByRole('button', { name: 'Level up' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Replace option' })).not.toBeInTheDocument();
  });
});

describe('Level-up', () => {
  it('starts from the header and discards an open draft with undo', async () => {
    const state = JSON.stringify({ ...hero, level: 4 });
    const draft = workflowDraftFixture({ workflowId: 'level-up', stepId: 'features', state });
    const { user, calls } = setUp({ draft });

    await sheetIsShown();
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('button', { name: 'Level up' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Discard' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('button', { name: 'Discard' })).toBeInTheDocument();
    await waitFor(() =>
      expect(calls.map(({ name }) => name)).toEqual([
        'discardCharacterWorkflow',
        'startCharacterWorkflow',
        'saveCharacterDraft',
      ]),
    );
    expect(calls[2]!.input).toMatchObject({ stepId: 'features', state });
  });

  it('is not offered at the highest level', async () => {
    setUp({ state: JSON.stringify({ ...hero, level: 20 }) });

    await sheetIsShown();
    expect(await screen.findByRole('button', { name: 'Change choices' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Level up' })).not.toBeInTheDocument();
  });

  it('can be started from the command bar', async () => {
    const { user, calls } = setUp();
    await sheetIsShown();
    await screen.findByRole('button', { name: 'Level up' });

    await user.keyboard('{Control>}p{/Control}');
    await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Level up');
    await user.click(await screen.findByRole('option', { name: /Level up/ }));

    await waitFor(() => expect(calls[0]?.input).toEqual({ id: 'character-1', workflowId: 'level-up' }));
  });

  it('leads through rolled hit points and what the level brings', async () => {
    const draft = workflowDraftFixture({
      workflowId: 'level-up',
      stepId: 'hit-points',
      state: JSON.stringify({ ...hero, level: 4 }),
    });
    const { container, user, characters } = setUp(
      { draft },
      {},
      {
        deriveStats: () => Promise.resolve(stats),
        options: (_plugin, { step }) =>
          Promise.resolve(
            step === 'hit-points'
              ? {
                  choices: [
                    {
                      key: 'level-up#hit-points-roll',
                      choice: {
                        id: 'hit-points-roll',
                        type: 'roll',
                        label: { en: 'Hit die' },
                        dice: '1d10',
                        targets: ['hitPointRoll'],
                      },
                    },
                  ],
                }
              : { choices: [], gains: ['dnd-2024:class:fighter'] },
          ),
        validateStep: () => Promise.resolve([]),
      },
    );

    await user.click(await screen.findByRole('link', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Roll 1d10' }));
    expect(screen.getByText(/^Rolled: \d+$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('heading', { name: 'What you gain' })).toBeInTheDocument();
    const gains = screen.getByRole('group', { name: 'Features and choices' });
    expect(gains).toHaveTextContent('Fighter');
    await expectNoAxeViolations(container);
    await waitFor(
      () => {
        const saved = JSON.parse(characters[0]!.draft!.state) as CharacterDraft;
        expect(saved.choices['level-up#hit-points-roll']!.rolls![0]).toBeGreaterThan(0);
      },
      { timeout: 3000 },
    );
  });
});
