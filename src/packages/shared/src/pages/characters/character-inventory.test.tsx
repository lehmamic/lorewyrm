import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, DerivedStats, Entry, Inventory, PluginPack } from '@lorewyrm/plugin-api';

import { mergePatch, type PlayPatch } from '../../character-sheet/merge-patch';
import { campaignFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const slots: Record<string, { slot?: string }> = {
  'dnd-2024:armor:reed-coat': { slot: 'armor' },
  'dnd-2024:armor:oak-vest': { slot: 'armor' },
  'dnd-2024:weapon:eel-hook': {},
};

const thing = (type: string, slug: string, name: string, tags: string[], data: object) =>
  ({ id: `dnd-2024:${type}:${slug}`, type, name: { en: name }, tags, data }) as Entry;

const crowns = (amount: number) => ({ amount, currency: 'crown' });

// The part reed-net is not in the pack of the plugin, only a content pack can bring it.
function kit(slug: string, name: string, parts: Record<string, number>): Entry {
  const contents = Object.entries(parts).map(([part, quantity]) => ({ entry: `dnd-2024:item:${part}`, quantity }));
  return { ...thing('item', slug, name, [], {}), contents };
}

const things = [
  thing('armor', 'reed-coat', 'Reed Coat', ['light'], { weight: 8, price: crowns(5), guard: 11 }),
  thing('armor', 'oak-vest', 'Oak Vest', [], { weight: 20, price: crowns(30) }),
  thing('weapon', 'eel-hook', 'Eel Hook', [], { weight: 0.5, price: crowns(2) }),
  thing('item', 'tallow', 'Tallow Candle', [], { weight: 1 }),
  thing('item', 'wick', 'Lamp Wick', [], {}),
  kit('roof-kit', 'Roof Kit', { tallow: 2, wick: 5 }),
  kit('sunk-kit', 'Sunk Kit', { tallow: 1, 'reed-net': 1 }),
];

const price = {
  id: 'price',
  label: { en: 'Price' },
  path: 'price',
  format: 'price' as const,
  currencies: [{ key: 'crown', label: { en: 'cr' } }],
};
const weight = { id: 'weight', label: { en: 'Weight (lb.)' }, path: 'weight' };

const bonded = {
  id: 'bonded',
  label: { en: 'Bonded' },
  title: { en: 'Bonds' },
  description: { en: "A new bond takes a night's rest." },
  limit: { resource: 'bonds', reason: { en: 'All your bonds are taken.' } },
  single: { en: 'You cannot bond with two of the same thing.' },
};

type Bonds = { places: number; offering?: string[]; locked?: string[] };

const bondable = ['reed-coat', 'eel-hook', 'tallow'];
const lock = { en: 'Needs the drilled fire hook.' };

function bundle(hasDetails: boolean, hasBonds = false) {
  const base = testBundleWithPackEntries('dnd-2024');
  const sections = base.pack.sheet!.sections.map((section) => ({
    ...section,
    fields: section.fields?.map((field) =>
      field.widget === 'inventory'
        ? { ...field, max: 'values.capacity', ...(hasBonds && { itemState: bonded }) }
        : field,
    ),
  }));
  const pack: PluginPack = {
    ...base.pack,
    // The picker shows all entries at once, hundreds of magic items make it slow in jsdom.
    entries: [...base.pack.entries.filter(({ type }) => type !== 'magic-item'), ...things],
    sheet: { ...base.pack.sheet!, sections },
    entryViews: {
      ...base.pack.entryViews,
      armor: {},
      weapon: {},
      item: {},
      ...(hasDetails && {
        armor: {
          groups: [{ id: 'light', label: { en: 'Light armor' }, tags: ['light'] }],
          facts: [weight, price, { id: 'guard', label: { en: 'Guard' }, path: 'guard' }],
        },
        weapon: { facts: [weight, price] },
        item: { facts: [weight] },
      }),
    },
  };
  return { ...base, pack };
}

const hero: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }],
};

function statsOf(inventory: Inventory, bonds?: Bonds): DerivedStats {
  const isOneOf = (entry: string, slugs: string[]) => slugs.some((slug) => entry.endsWith(`:${slug}`));
  return {
    values: { level: 1, capacity: 150 },
    entries: [{ id: 'dnd-2024:class:fighter' }],
    ...(bonds && { resources: { bonds: { max: bonds.places } } }),
    inventory: Object.fromEntries(
      Object.entries(inventory).map(([id, item]) => {
        const known = 'entry' in item ? slots[item.entry] : undefined;
        const derived = known ? { ...item, equipped: 'equipped' in item && item.equipped === true, ...known } : item;
        if (!bonds || !('entry' in derived) || !isOneOf(derived.entry, bonds.offering ?? bondable)) {
          return [id, derived];
        }
        const states = { bonded: derived.states?.bonded === true };
        const locks = isOneOf(derived.entry, bonds.locked ?? []) && { stateLocks: { bonded: lock } };
        return [id, { ...derived, states, ...locks }];
      }),
    ),
  };
}

const of = (slug: string, quantity = 1, equipped = false) => ({
  entry: things.find(({ id }) => id.endsWith(`:${slug}`))!.id,
  quantity,
  ...(equipped && { equipped }),
});

async function addItem(user: UserEvent, name: string) {
  await user.click(screen.getByRole('button', { name: 'Add an item' }));
  await user.keyboard(name);
  await user.click(await screen.findByRole('option', { name: new RegExp(name) }));
}

type Options = {
  search?: string;
  hasDetails?: boolean;
  viewerCanEdit?: boolean;
  viewerIsOwner?: boolean;
  lockedOptions?: object[];
  compendium?: EntryFixture[];
  bonds?: Bonds;
  order?: string[];
};

function setUp(
  inventory: Inventory,
  { search = '', hasDetails = true, compendium = [], lockedOptions, bonds, order, ...viewer }: Options = {},
) {
  const rulePlugin = rulePluginFixture(bundle(hasDetails, bonds !== undefined));
  const stats = statsOf(inventory, bonds);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(hero),
      draft: null,
      play: JSON.stringify({ inventory, inventoryOrder: order }),
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: JSON.parse(rulePlugin.manifest).version as string,
        stats: JSON.stringify(stats),
        rolls: '[]',
      },
      rulePlugin,
      ...(lockedOptions && { lockedOptions }),
      ...viewer,
    }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, hero, rulePlugin);
  const queries: { name: string; variables: Record<string, unknown> }[] = [];
  const app = renderApp({
    path: `/campaigns/campaign-1/characters/character-1?tab=inventory${search}`,
    createPluginHost: () =>
      createTestPluginHost([], {
        deriveStats: vi.fn((_, character) => Promise.resolve(statsOf(character.play?.inventory ?? inventory, bonds))),
        describeRolls: vi.fn(() => Promise.resolve([])),
      }),
    fetchGraphQL: createFixtureApi({
      compendium,
      onQuery: (name, variables) => {
        queries.push({ name, variables });
        return {};
      },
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
  const play = () => JSON.parse(characters[0]!.play!) as CharacterPlay;
  const stored = () => play().inventory!;
  const storedOrder = () => play().inventoryOrder;
  const change = (patch: PlayPatch) => {
    characters[0]!.play = JSON.stringify(mergePatch(JSON.parse(characters[0]!.play!) as CharacterPlay, patch));
  };
  return { ...app, user: userEvent.setup(), calls, queries, stored, storedOrder, change };
}

const equipment = () => screen.findByRole('table', { name: 'Equipment' });
const switchOf = (name: string) => screen.getByRole('switch', { name: `Equip ${name}` });
const columns = (table: HTMLElement) =>
  within(table)
    .getAllByRole('columnheader')
    .map(({ textContent }) => textContent);
const rowNames = (table: HTMLElement) =>
  within(table)
    .getAllByRole('rowheader')
    .map(({ textContent }) => textContent);
const equippedOf = (inventory: Inventory) =>
  Object.values(inventory).flatMap((item) => ('equipped' in item && item.equipped ? [item] : []));

describe('The inventory of the character sheet', () => {
  it('shows each copy of an equippable item in a row of its own and keeps one per slot', async () => {
    const { user, stored, container } = setUp({ coats: of('reed-coat', 2), vest: of('oak-vest', 1, true) });
    const table = await equipment();

    expect(rowNames(table)).toEqual(['Reed CoatLight armor', 'Reed CoatLight armor', 'Oak Vest']);
    expect(switchOf('Oak Vest')).toBeChecked();
    await expectNoAxeViolations(container);

    await user.click(switchOf('Reed Coat, 2 of 2'));

    await waitFor(() => expect(equippedOf(stored())).toEqual([{ ...of('reed-coat'), equipped: true }]));
    expect(switchOf('Reed Coat, 2 of 2')).toBeChecked();
    expect(switchOf('Reed Coat, 2 of 2')).toHaveFocus();
    expect(switchOf('Reed Coat, 1 of 2')).not.toBeChecked();
    expect(switchOf('Oak Vest')).not.toBeChecked();
  });

  it('equips any number of items without a slot and keeps one row for what cannot be equipped', async () => {
    const { user, stored } = setUp({ hooks: of('eel-hook', 2), candles: of('tallow', 3) });
    await equipment();

    await user.click(switchOf('Eel Hook, 1 of 2'));
    await user.click(switchOf('Eel Hook, 2 of 2'));
    await waitFor(() => expect(equippedOf(stored()).length).toBeGreaterThan(0));
    expect(switchOf('Eel Hook, 1 of 2')).toBeChecked();
    expect(switchOf('Eel Hook, 2 of 2')).toBeChecked();

    expect(screen.queryByRole('switch', { name: 'Equip Tallow Candle' })).not.toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Quantity of Tallow Candle' })).toHaveValue('3');
    await addItem(user, 'Tallow Candle');
    await waitFor(() => expect(stored().candles).toMatchObject({ quantity: 4 }));

    await addItem(user, 'Eel Hook');
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Equip Eel Hook, 3 of 3' })).not.toBeChecked());
  });

  it('loads the items to add only when the field is opened', async () => {
    const { user, queries } = setUp({ hooks: of('eel-hook') });
    const searches = () =>
      queries.filter(
        ({ name, variables }) => name === 'loadRuleEntriesQuery' && (variables.types as string[]).includes('armor'),
      );
    await equipment();
    expect(searches()).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Add an item' }));
    await screen.findByRole('option', { name: /Oak Vest/ });
    expect(searches()).toHaveLength(1);

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Add an item' }));
    await screen.findByRole('option', { name: /Oak Vest/ });
    expect(searches()).toHaveLength(1);
  });

  it('shares one row from five copies on', async () => {
    const { user } = setUp({ hooks: of('eel-hook', 6) });
    const table = await equipment();
    const quantity = () => screen.getByRole('spinbutton', { name: 'Quantity of Eel Hook' });

    expect(quantity()).toHaveValue('6');
    await user.click(switchOf('Eel Hook'));
    await waitFor(() => expect(rowNames(table)).toHaveLength(2));
    expect(screen.getByRole('spinbutton', { name: 'Quantity of Eel Hook, 2 of 2' })).toHaveValue('5');

    await user.click(switchOf('Eel Hook, 1 of 2'));
    await waitFor(() => expect(rowNames(table)).toHaveLength(1));
    expect(quantity()).toHaveValue('6');
    expect(switchOf('Eel Hook')).toHaveFocus();

    await user.clear(quantity());
    await user.type(quantity(), '4{Enter}');
    await waitFor(() => expect(rowNames(table)).toHaveLength(4));
    expect(switchOf('Eel Hook, 1 of 4')).toHaveFocus();
  });

  it('leaves the focus where the user went when the typed quantity splits the shared row', async () => {
    const { user } = setUp({ hooks: of('eel-hook', 6) });
    const table = await equipment();
    const quantity = screen.getByRole('spinbutton', { name: 'Quantity of Eel Hook' });
    const ownItem = screen.getByRole('textbox', { name: 'Name of your own item' });

    await user.clear(quantity);
    await user.type(quantity, '4');
    await user.click(ownItem);

    await waitFor(() => expect(rowNames(table)).toHaveLength(4));
    expect(ownItem).toHaveFocus();
    await user.keyboard('Map');
    expect(ownItem).toHaveValue('Map');
  });

  it('sends nothing when the typed quantity is the one that is already there', async () => {
    const { user, calls, stored } = setUp({ hooks: of('eel-hook', 6), candles: of('tallow', 3) });
    await equipment();
    const quantityOf = (name: string) => screen.getByRole('spinbutton', { name: `Quantity of ${name}` });

    await user.clear(quantityOf('Tallow Candle'));
    await user.type(quantityOf('Tallow Candle'), '3{Enter}');
    await user.clear(quantityOf('Eel Hook'));
    await user.type(quantityOf('Eel Hook'), '6{Enter}');
    await user.click(screen.getByRole('button', { name: 'One Tallow Candle more' }));

    await waitFor(() => expect(stored().candles).toMatchObject({ quantity: 4 }));
    expect(calls.filter(({ name }) => name === 'changeCharacterPlay')).toHaveLength(1);
  });

  it('undoes a removal without losing what was added and changed since', async () => {
    const { user, stored } = setUp({ hooks: of('eel-hook', 3), candles: of('tallow', 3) });
    const table = await equipment();
    const hooks = () => rowNames(table).filter((name) => name === 'Eel Hook');

    await user.click(screen.getByRole('button', { name: 'Remove Eel Hook, 1 of 3' }));
    const undo = await screen.findByRole('button', { name: /Undo/ });
    await addItem(user, 'Eel Hook');
    await waitFor(() => expect(hooks()).toHaveLength(3));
    await user.click(screen.getByRole('button', { name: 'One Tallow Candle more' }));
    await user.click(undo);

    await waitFor(() => expect(hooks()).toHaveLength(4));
    await waitFor(() => expect(stored().candles).toMatchObject({ quantity: 4 }));
  });

  it('undoes a removal against the newest state after another tab was opened', async () => {
    const { user, router, stored, change } = setUp({ hooks: of('eel-hook', 3) });
    await equipment();

    await user.click(screen.getByRole('button', { name: 'Remove Eel Hook, 1 of 3' }));
    const undo = await screen.findByRole('button', { name: /Undo/ });
    await act(() => router.navigate('/characters'));
    change({ inventory: { hooks: { quantity: 3 } } });
    await user.click(undo);

    await waitFor(() => expect(Object.values(stored()).reduce((total, { quantity }) => total + quantity, 0)).toBe(4));
  });

  it('removes one row, moves the focus on and brings it back with undo', async () => {
    const before = { coats: of('reed-coat', 2, true) };
    const { user, stored } = setUp(before);
    await equipment();

    await user.click(screen.getByRole('button', { name: 'Remove Reed Coat, 1 of 2' }));

    await waitFor(() => expect(stored()).toEqual({ coats: { ...of('reed-coat'), equipped: false } }));
    expect(screen.getByRole('button', { name: 'Remove Reed Coat' })).toHaveFocus();
    const undo = await screen.findByRole('button', { name: /Undo/ });
    // The region of the toasts takes clicks one render after the toast is there
    await waitFor(() => expect(undo.closest('[role="region"]')).not.toHaveStyle({ pointerEvents: 'none' }));
    await user.click(undo);
    await waitFor(() => expect(switchOf('Reed Coat, 1 of 2')).toBeChecked());
  });

  it('shows the details of the entries, the carried weight and no column without content', async () => {
    setUp({ coats: of('reed-coat'), candles: of('tallow', 3), coin: { name: 'Lucky coin', quantity: 1 } });
    const table = await equipment();
    const all = ['Order', 'Active', 'Name', 'Weight', 'Quantity', 'Price', 'Notes', 'Actions'];

    expect(columns(table)).toEqual(all);
    expect(columns(screen.getByRole('table', { name: 'Other possessions' }))).toEqual(all);
    const coat = within(table).getByRole('row', { name: /Reed Coat/ });
    expect(coat).toHaveTextContent('Weight8 lb.');
    expect(coat).toHaveTextContent('5 cr');
    expect(coat).toHaveTextContent('Guard: 11');
    expect(within(table).getByRole('row', { name: /Tallow/ })).toHaveTextContent('3 lb.');
    expect(screen.getByText('Carried weight: 11 lb. of 150 lb.')).toBeInTheDocument();
  });

  it('shows only the switch, name and quantity without details in the plugin', async () => {
    setUp({ coats: of('reed-coat') }, { hasDetails: false });

    expect(columns(await equipment())).toEqual(['Active', 'Name', 'Quantity', 'Actions']);
    expect(screen.queryByText(/Carried weight/)).not.toBeInTheDocument();
  });

  it('keeps search and filter in the address and combines them', async () => {
    const { user, router } = setUp({ coats: of('reed-coat'), coin: { name: 'Lucky coin', quantity: 1 } });
    await equipment();
    const names = () => screen.queryAllByRole('rowheader').map(({ textContent }) => textContent);

    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'LIGHT');
    await waitFor(() => expect(router.state.location.search).toBe('?tab=inventory&itemSearch=LIGHT'));
    await waitFor(() => expect(names()).toEqual(['Reed CoatLight armor']));

    await user.click(screen.getByRole('radio', { name: 'Other possessions' }));
    expect(router.state.location.search).toBe('?tab=inventory&itemSearch=LIGHT&items=other');
    expect(names()).toEqual([]);
    expect(screen.getByText('No item matches the search.')).toBeInTheDocument();

    await act(() => router.navigate(-1));
    expect(router.state.location.search).toBe('?tab=inventory&itemSearch=LIGHT');
    expect(names()).toEqual(['Reed CoatLight armor']);
  });

  it('keeps the search usable until it is cleared when the last item is gone', async () => {
    const { user, router } = setUp({ coats: of('reed-coat') }, { search: '&itemSearch=coat' });
    await equipment();

    await user.click(screen.getByRole('button', { name: 'Remove Reed Coat' }));
    await waitFor(() => expect(screen.queryByRole('table', { name: 'Equipment' })).not.toBeInTheDocument());

    expect(screen.getByRole('searchbox', { name: 'Search items' })).toHaveValue('coat');
    await user.click(screen.getByRole('button', { name: 'Clear the search' }));
    await waitFor(() => expect(screen.queryByRole('searchbox', { name: 'Search items' })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe('?tab=inventory');
  });

  it('reads search and filter from the address', async () => {
    setUp({ coats: of('reed-coat'), coin: { name: 'Lucky coin', quantity: 1 } }, { search: '&items=other' });

    expect(await screen.findByRole('table', { name: 'Other possessions' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Equipment' })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search items' })).toHaveValue('');
  });

  it('shows someone who cannot edit no controls and no empty group', async () => {
    const { container } = setUp({ coats: of('reed-coat', 2, true) }, { viewerCanEdit: false });
    const table = await equipment();

    expect(within(table).getAllByRole('row', { name: /Reed Coat/ })).toHaveLength(2);
    expect(within(table).getByText('Equipped')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Other possessions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Remove|Add)/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('locks equipping and the compendium, not removing, quantities and own items', async () => {
    const lockedOptions = [
      {
        __typename: 'LockedOption',
        entryId: 'dnd-2024:class:fighter',
        name: 'Fighter',
        books: ['Sample Handbook'],
        isChosen: true,
        isItem: false,
      },
    ];
    const { user, stored } = setUp({ coats: of('reed-coat', 2, true), candles: of('tallow', 2) }, { lockedOptions });
    await equipment();

    expect(switchOf('Reed Coat, 1 of 2')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add an item' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove Reed Coat, 1 of 2' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove Reed Coat, 2 of 2' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Remove Tallow Candle' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'One Tallow Candle more' }));
    await waitFor(() => expect(stored().candles).toMatchObject({ quantity: 3 }));
    await user.type(screen.getByRole('textbox', { name: 'Name of your own item' }), 'Map{Enter}');
    await waitFor(() => expect(stored()['own-1']).toEqual({ name: 'Map', quantity: 1 }));
  });

  it.each([true, false])('shows nothing of an entry of a closed book (owner: %s)', async (viewerIsOwner) => {
    const closed = entryFixture({
      id: 'dnd-2024:armor:reed-mail',
      type: 'armor',
      name: 'Reed Mail',
      restricted: true,
      description: null,
      data: null,
    });
    setUp(
      { mail: { entry: 'dnd-2024:armor:reed-mail', quantity: 1 }, coats: of('reed-coat') },
      { viewerIsOwner, compendium: [closed] },
    );

    const row = await screen.findByRole('row', { name: /Reed Mail/ });
    expect(within(row).getByRole('rowheader')).toHaveTextContent(/^Reed Mail$/);
    expect(row).not.toHaveTextContent(/lb\.|cr|Guard/);
  });
});

const withBond = (slug: string, quantity = 1, equipped = false) => ({
  ...of(slug, quantity, equipped),
  states: { bonded: true },
});

const bondSwitch = (name: string) => screen.getByRole('switch', { name: `Bonded: ${name}` });
const bonds = () => screen.findByRole('list', { name: 'Bonds' });
const bondedOf = (inventory: Inventory) =>
  Object.values(inventory).filter((item) => 'states' in item && item.states?.bonded);
const counter = (text: string) => within(screen.getByRole('region', { name: 'Bonds' })).getByText(text);

describe('The item state in the inventory', () => {
  it('switches it by keyboard, keeps the focus, counts it and marks the copy in the table', async () => {
    const { user, stored, container } = setUp({ coats: of('reed-coat', 2, true) }, { bonds: { places: 2 } });
    await bonds();
    expect(screen.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent)).toEqual([
      'Equipment',
      'Bonds',
      'Other possessions',
      'Crafting',
    ]);
    expect(counter('0 of 2')).toBeInTheDocument();
    expect(screen.getByText("A new bond takes a night's rest.")).toBeInTheDocument();

    bondSwitch('Reed Coat, 2 of 2').focus();
    await user.keyboard(' ');

    await waitFor(() => expect(bondedOf(stored())).toEqual([expect.objectContaining({ quantity: 1 })]));
    expect(bondSwitch('Reed Coat, 2 of 2')).toBeChecked();
    expect(bondSwitch('Reed Coat, 2 of 2')).toHaveFocus();
    expect(bondSwitch('Reed Coat, 1 of 2')).toBeDisabled();
    expect(counter('1 of 2')).toBeInTheDocument();
    expect(within(await bonds()).getByText('Bonded, but not equipped')).toBeInTheDocument();
    expect(switchOf('Reed Coat, 1 of 2')).toBeChecked();
    const [first, second] = within(await equipment()).getAllByRole('row', { name: /Reed Coat/ });
    expect(first).not.toHaveTextContent('Bonded');
    expect(second).toHaveTextContent('Bonded');
    await expectNoAxeViolations(container);

    await user.keyboard(' ');
    await waitFor(() => expect(bondedOf(stored())).toEqual([]));
    expect(bondSwitch('Reed Coat, 2 of 2')).toHaveFocus();
  });

  it('takes one of the shared row and gives the focus to it again', async () => {
    const { user, stored } = setUp({ candles: of('tallow', 5) }, { bonds: { places: 2 } });
    await bonds();

    await user.click(bondSwitch('Tallow Candle'));

    await waitFor(() => expect(bondSwitch('Tallow Candle, 1 of 2')).toBeChecked());
    expect(bondSwitch('Tallow Candle, 2 of 2')).toBeDisabled();
    expect(screen.getByRole('spinbutton', { name: 'Quantity of Tallow Candle, 2 of 2' })).toHaveValue('4');
    expect(screen.queryByRole('spinbutton', { name: 'Quantity of Tallow Candle, 1 of 2' })).not.toBeInTheDocument();

    await user.click(bondSwitch('Tallow Candle, 1 of 2'));

    await waitFor(() => expect(bondSwitch('Tallow Candle')).toHaveFocus());
    expect(Object.values(stored())).toEqual([expect.objectContaining({ quantity: 5 })]);
  });

  it.each<[string, Inventory, Bonds, string]>([
    [
      'all places are taken',
      { hook: withBond('eel-hook'), candle: of('tallow') },
      { places: 1 },
      'All your bonds are taken.',
    ],
    [
      'another of the same has it',
      { one: withBond('tallow'), candle: of('tallow', 1) },
      { places: 3 },
      'You cannot bond with two of the same thing.',
    ],
    ['the item is locked', { candle: of('tallow') }, { places: 3, locked: ['tallow'] }, lock.en],
    ['there are no places', { candle: of('tallow') }, { places: 0 }, 'All your bonds are taken.'],
  ])('cannot be switched on when %s and says why', async (_, inventory, options, reason) => {
    const { container } = setUp(inventory, { bonds: options });
    await bonds();
    const names = screen.getAllByRole('switch', { name: /^Bonded: Tallow Candle/ });
    const blocked = names.filter((element) => element.getAttribute('aria-checked') !== 'true');

    expect(blocked).toHaveLength(1);
    expect(blocked[0]).toBeDisabled();
    expect(blocked[0]).toHaveAccessibleDescription(reason);
    expect(within(await bonds()).getByText(reason)).toBeVisible();
    await expectNoAxeViolations(container);
  });

  it('keeps a state over the limit with a hint until it is switched off', async () => {
    const { user, stored } = setUp({ hook: withBond('eel-hook') }, { bonds: { places: 0 } });
    await bonds();

    expect(counter('1 of 0')).toBeInTheDocument();
    expect(bondSwitch('Eel Hook')).toBeChecked();
    expect(bondSwitch('Eel Hook')).toBeEnabled();
    expect(bondSwitch('Eel Hook')).toHaveAccessibleDescription('All your bonds are taken.');

    await user.click(bondSwitch('Eel Hook'));

    await waitFor(() => expect(bondedOf(stored())).toEqual([]));
    expect(bondSwitch('Eel Hook')).toBeDisabled();
    await waitFor(() =>
      expect(document.activeElement).toBe(within(screen.getByRole('list', { name: 'Bonds' })).getByRole('button')),
    );
  });

  it.each<[string, Inventory, Bonds | undefined]>([
    ['the sheet declares no state', { coats: of('reed-coat') }, undefined],
    ['no item offers it', { vest: of('oak-vest') }, { places: 2 }],
  ])('has no group when %s', async (_, inventory, options) => {
    setUp(inventory, { bonds: options, search: '&items=state' });
    await equipment();

    expect(screen.queryByRole('heading', { name: 'Bonds' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Bonds' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Other possessions' })).toBeInTheDocument();
  });

  it('keeps its filter in the address and follows the search', async () => {
    const { user, router } = setUp({ coats: of('reed-coat'), candle: of('tallow') }, { bonds: { places: 2 } });
    await bonds();

    await user.click(screen.getByRole('radio', { name: 'Bonds' }));
    expect(router.state.location.search).toBe('?tab=inventory&items=state');
    expect(screen.queryByRole('table', { name: 'Equipment' })).not.toBeInTheDocument();
    expect(within(await bonds()).getAllByRole('listitem')).toHaveLength(2);

    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'candle');
    await waitFor(() => expect(screen.queryByRole('switch', { name: 'Bonded: Reed Coat' })).not.toBeInTheDocument());
    await user.clear(screen.getByRole('searchbox', { name: 'Search items' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'nothing');
    expect(await screen.findByText('No item matches the search.')).toBeInTheDocument();
  });

  it('shows someone who cannot edit a mark instead of a switch', async () => {
    const { container } = setUp(
      { coats: withBond('reed-coat'), candle: of('tallow') },
      { bonds: { places: 2 }, viewerCanEdit: false },
    );
    const [coat, candle] = within(await bonds()).getAllByRole('listitem');

    expect(coat).toHaveTextContent('Bonded');
    expect(candle).not.toHaveTextContent('Bonded');
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(counter('1 of 2')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('brings the state back with the undo of a removal', async () => {
    const { user, stored } = setUp({ hook: withBond('eel-hook') }, { bonds: { places: 1 } });
    await bonds();

    await user.click(screen.getByRole('button', { name: 'Remove Eel Hook' }));
    await waitFor(() => expect(stored()).toEqual({}));
    const toast = (await screen.findByText('Removed Eel Hook')).closest('li')!;
    await user.click(within(toast).getByRole('button', { name: /Undo/ }));

    await waitFor(() => expect(bondSwitch('Eel Hook')).toBeChecked());
  });

  it('switches nothing while the character is locked', async () => {
    const lockedOptions = [
      {
        __typename: 'LockedOption',
        entryId: 'dnd-2024:class:fighter',
        name: 'Fighter',
        books: ['Sample Handbook'],
        isChosen: true,
        isItem: false,
      },
    ];
    setUp({ coats: withBond('reed-coat'), candle: of('tallow') }, { bonds: { places: 2 }, lockedOptions });
    await bonds();
    const text =
      'Equipping, Bonds and items from the compendium are locked until the missing option is available again.';

    expect(bondSwitch('Reed Coat')).toBeDisabled();
    expect(bondSwitch('Tallow Candle')).toBeDisabled();
    expect(bondSwitch('Tallow Candle')).toHaveAccessibleDescription(text);
    expect(screen.getByRole('button', { name: 'Remove Reed Coat' })).toBeEnabled();
  });
});

const mixed: Inventory = {
  coats: of('reed-coat', 2),
  candles: of('tallow', 3),
  coin: { name: 'Lucky coin', quantity: 1 },
  vest: of('oak-vest'),
};

const namesIn = async (table: string) => rowNames(await screen.findByRole('table', { name: table }));
const handle = (name: string) => screen.getByRole('button', { name: `Move ${name}` });
const handles = () => screen.queryAllByRole('button', { name: /^Move / });

describe('The order of the inventory', () => {
  it('moves all copies of an item with the arrow keys, saves the ids and announces the position', async () => {
    const { user, stored, storedOrder, container } = setUp(mixed);
    await equipment();
    expect(handles().map((button) => button.getAttribute('aria-label'))).toEqual([
      'Move Reed Coat',
      'Move Tallow Candle',
      'Move Oak Vest',
    ]);
    await expectNoAxeViolations(container);

    handle('Reed Coat').focus();
    await user.keyboard('{ArrowDown}');

    expect(await namesIn('Equipment')).toEqual([
      'Tallow Candle',
      'Reed CoatLight armor',
      'Reed CoatLight armor',
      'Oak Vest',
    ]);
    expect(handle('Reed Coat')).toHaveFocus();
    expect(screen.getByText('Reed Coat moved to position 2 of 3')).toHaveAttribute('aria-live', 'polite');
    await waitFor(() => expect(storedOrder()).toEqual(['candles', 'coats', 'coin', 'vest']));
    expect(stored()).toEqual(mixed);

    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(storedOrder()).toEqual(['candles', 'vest', 'coin', 'coats']));
    expect(handle('Reed Coat')).toHaveFocus();
  });

  it('moves one of two stacks of the same item through the menu and keeps the focus on it', async () => {
    const { user, storedOrder } = setUp({ first: of('tallow', 2), second: of('tallow', 7) });
    await equipment();

    handle('Tallow Candle, 1 of 2').focus();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('menuitem', { name: 'Move to bottom' }));

    await waitFor(() => expect(storedOrder()).toEqual(['second', 'first']));
    await waitFor(() => expect(handle('Tallow Candle, 2 of 2')).toHaveFocus());
    expect(screen.getByRole('spinbutton', { name: 'Quantity of Tallow Candle, 2 of 2' })).toHaveValue('2');
  });

  it('shows the stored order and keeps it through equipping and a new quantity, new items last', async () => {
    const { user, storedOrder } = setUp(mixed, { order: ['vest', 'candles', 'gone', 'coats'] });
    await equipment();
    const ordered = ['Oak Vest', 'Tallow Candle', 'Reed CoatLight armor', 'Reed CoatLight armor'];
    expect(await namesIn('Equipment')).toEqual(ordered);

    await user.click(switchOf('Reed Coat, 2 of 2'));
    await user.click(screen.getByRole('button', { name: 'One Tallow Candle more' }));
    await addItem(user, 'Eel Hook');

    await waitFor(async () => expect(await namesIn('Equipment')).toEqual([...ordered, 'Eel Hook']));
    expect(storedOrder()!.slice(0, 2)).toEqual(['vest', 'candles']);
  });

  it('has no handle and no column for someone who cannot edit, but shows the order', async () => {
    setUp(mixed, { order: ['vest'], viewerCanEdit: false });
    const table = await equipment();

    expect(rowNames(table)[0]).toBe('Oak Vest');
    expect(handles()).toEqual([]);
    expect(columns(table)).not.toContain('Order');
  });

  it('has no handle during a search', async () => {
    const { user } = setUp(mixed);
    await equipment();

    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'coat');

    await waitFor(() => expect(handles()).toEqual([]));
    expect(columns(await equipment())).not.toContain('Order');
  });

  it('still moves while the character is locked', async () => {
    const { user, storedOrder } = setUp(mixed, { lockedOptions: [lockedClass] });
    await equipment();

    handle('Oak Vest').focus();
    await user.keyboard('{ArrowUp}');

    await waitFor(() => expect(storedOrder()).toEqual(['coats', 'vest', 'coin', 'candles']));
  });
});

const lockedClass = {
  __typename: 'LockedOption',
  entryId: 'dnd-2024:class:fighter',
  name: 'Fighter',
  books: ['Sample Handbook'],
  isChosen: true,
  isItem: false,
};

const unpack = (name: string) => screen.getByRole('button', { name: `Unpack ${name}` });
const unavailable = 'A part of it is not available to you.';

describe('Unpacking in the inventory', () => {
  it('replaces one pack by its parts, adds to what is carried and takes it back with undo', async () => {
    const before = { kits: of('roof-kit', 2), candles: of('tallow', 3) };
    const { user, stored } = setUp(before);
    await equipment();

    await user.click(unpack('Roof Kit'));
    const toast = (await screen.findByText('Unpacked Roof Kit')).closest('li')!;

    await waitFor(() =>
      expect(stored()).toEqual({
        kits: of('roof-kit'),
        candles: of('tallow', 5),
        'item-wick-1': of('wick', 5),
      }),
    );
    expect(await namesIn('Equipment')).toEqual(['Roof KitUnpack', 'Tallow Candle', 'Lamp Wick']);
    expect(unpack('Roof Kit')).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'One Tallow Candle more' }));
    await user.click(within(toast).getByRole('button', { name: /Undo/ }));

    await waitFor(() => expect(stored()).toEqual({ kits: of('roof-kit', 2), candles: of('tallow', 4) }));
  });

  it('waits for a part of a content pack instead of calling it missing', async () => {
    const net = entryFixture({ id: 'dnd-2024:item:reed-net', type: 'item', name: 'Reed Net' });
    const { user, stored } = setUp({ kit: of('sunk-kit') }, { compendium: [net] });
    await equipment();

    expect(screen.queryByText(unavailable)).not.toBeInTheDocument();
    await waitFor(() => expect(unpack('Sunk Kit')).toBeEnabled());
    await user.click(unpack('Sunk Kit'));

    await waitFor(() => expect(Object.keys(stored())).toEqual(['item-tallow-1', 'item-reed-net-1']));
  });

  it.each([
    ['nobody has it', []],
    [
      'its book is closed',
      [entryFixture({ id: 'dnd-2024:item:reed-net', type: 'item', name: 'Reed Net', restricted: true })],
    ],
  ])('cannot unpack when %s and says why', async (_, compendium) => {
    const { container } = setUp({ kit: of('sunk-kit') }, { compendium });
    await equipment();

    expect(await screen.findByText(unavailable)).toBeVisible();
    expect(unpack('Sunk Kit')).toBeDisabled();
    expect(unpack('Sunk Kit')).toHaveAccessibleDescription(unavailable);
    await expectNoAxeViolations(container);
  });

  it('does not unpack while the character is locked and shows someone who cannot edit no button', async () => {
    const { unmount } = setUp({ kit: of('roof-kit') }, { lockedOptions: [lockedClass] });
    await equipment();
    expect(unpack('Roof Kit')).toBeDisabled();
    unmount();

    setUp({ kit: of('roof-kit') }, { viewerCanEdit: false });
    await equipment();
    expect(screen.queryByRole('button', { name: /^Unpack/ })).not.toBeInTheDocument();
  });
});

describe('Equal items in the inventory', () => {
  const rowsOf = async (name: RegExp) => within(await equipment()).getAllByRole('row', { name });

  it('shows their equal notes once, on the first row, and their marks on every copy', async () => {
    const bondedCoat = { ...of('reed-coat'), states: { bonded: true } };
    const { user } = setUp({ coats: bondedCoat, spare: bondedCoat }, { bonds: { places: 2 } });
    const [first, second] = await rowsOf(/Reed Coat/);

    expect(first).toHaveTextContent('Guard: 11');
    expect(second).not.toHaveTextContent('Guard: 11');
    expect(first).toHaveTextContent('Bonded');
    expect(second).toHaveTextContent('Bonded');

    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'reed');
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Move / })).not.toBeInTheDocument());
    const [shownFirst, shownSecond] = await rowsOf(/Reed Coat/);
    expect(shownFirst).toHaveTextContent('Guard: 11');
    expect(shownSecond).not.toHaveTextContent('Guard: 11');
  });

  it('names the number of pieces on the tag of the dragged item', async () => {
    setUp({ coats: of('reed-coat', 2), candles: of('tallow', 3), vest: of('oak-vest') });
    await equipment();
    const drag = (name: string) => {
      const button = handle(name);
      fireEvent.pointerDown(button, { pointerId: 1, button: 0, clientY: 0 });
      fireEvent.pointerMove(button, { pointerId: 1, clientY: 50 });
      const text = document.querySelector('[data-reorder-tag]')!.textContent;
      fireEvent.keyDown(button, { key: 'Escape' });
      return text;
    };

    expect(drag('Reed Coat')).toBe('Reed Coat2 pieces');
    expect(drag('Tallow Candle')).toBe('Tallow Candle3 pieces');
    expect(drag('Oak Vest')).toBe('Oak Vest');
  });
});
