import '@lorewyrm/design-system/tokens.css';

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type {
  CharacterDraft,
  CharacterPlay,
  DerivedStats,
  PluginBundle,
  RollDescription,
  SheetSection,
} from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import type { PackValues } from '../../rule-engine/pack-values';
import type { PluginHost } from '../../rule-engine/plugin-host';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { type EntryFixture, entryFixture } from '../../test/compendium-fixtures';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';
import {
  createTestPluginHost,
  rulePluginFixture,
  testBundle,
  testBundleWithPackEntries,
} from '../../test/test-plugin-host';
import {
  headingLookOf,
  plainHeading,
  surfaceOf,
  testColors,
  testSurface,
  themed,
  themedHeading,
  unthemed,
} from '../../test/themed-plugin';

const path = '/campaigns/campaign-1/characters/character-1/print';
const dnd = testBundleWithPackEntries('dnd-2024');
const guild = 'dnd-2024:class:tide-singer';
const spells = Array.from({ length: 32 }, (_, index) => `dnd-2024:spell:tide-${index}`);

const hero: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 3,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [{ id: guild }],
  data: { details: { alignment: 'Neutral' } },
};
const stats: DerivedStats = {
  values: {
    level: 3,
    proficiencyBonus: 2,
    str: 16,
    strModifier: 3,
    armorClass: 16,
    initiative: 2,
    'spellSlots.level1': 4,
  },
  resources: {
    hitPoints: { max: 28, recharge: 'long-rest' },
    hitDice: { max: 3, recharge: 'long-rest' },
  },
  texts: { speed: { en: '30 ft.', de: '30 Fuss' }, hitDice: { en: '3d8', de: '3W8' } },
  entries: [{ id: guild }, ...spells.map((id, index) => ({ id, level: index === 0 ? 0 : 1 }))],
};
const rolls = [
  { id: 'save-str', type: 'save', label: 'Strength', modifier: 5, proficiency: 'proficient', text: '1d20+5' },
  { id: 'skill-athletics', type: 'check', label: 'Athletics', modifier: 7, proficiency: 'expertise', text: '1d20+7' },
  ...Array.from({ length: 8 }, (_, index) => ({
    id: `blade-${index}`,
    type: 'attack',
    entry: `dnd-2024:weapon:blade-${index}`,
    label: `Blade ${index}`,
    modifier: 5,
    text: '1d20+5',
    damage: [{ id: 'hit', type: 'damage', text: '1d8+3 Slashing' }],
    notes: 'Versatile',
  })),
] as RollDescription[];

const tides = spells.map((id, index) =>
  entryFixture({
    id,
    name: `Tide ${String(index).padStart(2, '0')}`,
    description: `The sea answers call ${index}.`,
    data: JSON.stringify({ level: index === 0 ? 0 : 1, concentration: index === 1, range: '60 ft' }),
  }),
);
const singer = entryFixture({ id: guild, type: 'class', name: 'Tide Singer', data: null, facets: [] });

type SetUpOptions = {
  bundles?: PluginBundle[];
  at?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  play?: CharacterPlay;
  character?: Partial<CharacterFixture>;
  compendium?: EntryFixture[];
  host?: Partial<PluginHost>;
  packValues?: PackValues;
};

function setUp({
  at = path,
  locale,
  bundle = dnd,
  play = {},
  character = {},
  compendium = [singer, ...tides],
  bundles = [],
  packValues,
  host = {
    deriveStats: vi.fn(() => Promise.resolve(stats)),
    describeRolls: vi.fn(() => Promise.resolve(rolls)),
  },
}: SetUpOptions = {}) {
  const rulePlugin = rulePluginFixture(bundle, packValues);
  const ruleSystem = { __typename: 'RuleSystem', id: bundle.manifest.id, name: 'Rules' };
  const onMutation = vi.fn(() => ({}));
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(hero),
      draft: null,
      play: JSON.stringify(play),
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: bundle.manifest.version,
        stats: JSON.stringify(stats),
        rolls: JSON.stringify(rolls),
      },
      ruleSystem,
      rulePlugin,
      ...character,
    }),
  ];
  const app = renderApp({
    path: at,
    locale,
    createPluginHost: () => createTestPluginHost(bundles, host),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters })],
      compendium,
      onMutation,
    }),
  });
  return { ...app, host, onMutation };
}

const frame = (name: string) => screen.getAllByRole('region', { name })[0]!;

const bottomLine = (element: Element) => getComputedStyle(element).borderBottomColor;

async function findSheet() {
  return screen.findByRole('region', { name: 'Page 1' });
}

describe('Printing a character sheet', () => {
  it('prints it in the light colors of the theme in dark mode', async () => {
    window.localStorage.setItem('dm-tool-theme', 'dark');
    setUp({ bundle: themed(dnd) });

    expect(surfaceOf(await findSheet())).toBe(testSurface.light);
  });

  it.each([
    [
      'the theme',
      themed(dnd),
      { frame: testColors.border, line: testColors.divider, strongLine: testColors.divider },
      themedHeading,
    ],
    [
      'Lorewyrm without a theme',
      unthemed(dnd),
      { frame: 'rgb(71, 85, 105)', line: 'rgb(148, 163, 184)', strongLine: 'rgb(71, 85, 105)' },
      plainHeading,
    ],
  ])('prints lines, outlines and part headings in the look of %s', async (_, bundle, lines, heading) => {
    setUp({ bundle });
    const sheet = await findSheet();
    const strength = within(frame('Strength'));

    expect({
      tableRow: bottomLine(screen.getByRole('cell', { name: 'Blade 0' })),
      abilityModifier: bottomLine(strength.getByText('+3')),
      abilityScore: bottomLine(strength.getByText('16')),
      savingThrow: bottomLine(strength.getAllByRole('listitem')[0]!),
      rollValue: bottomLine(strength.getByText('+7')),
      formLine: bottomLine(within(sheet).getByText('Aria')),
      partHeading: headingLookOf(within(sheet).getByRole('heading', { name: 'Weapons' })),
    }).toEqual({
      tableRow: lines.line,
      abilityModifier: lines.frame,
      abilityScore: lines.frame,
      savingThrow: lines.strongLine,
      rollValue: lines.line,
      formLine: lines.strongLine,
      partHeading: heading,
    });
  });

  it('prints nothing when the client needs an update', async () => {
    setUp({ character: { rulePlugin: null, rulePluginNeedsClientUpdate: true } });

    expect(await screen.findByText('Reload the page to use this rule system')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Page 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });

  it('prints both pages with the calculated values and sends no mutation', async () => {
    const { container, onMutation } = setUp();

    const sheet = await findSheet();
    expect(within(sheet).getByText('Aria')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Marks' })).not.toBeInTheDocument();
    expect(frame('Speed')).toHaveTextContent('30 ft.');
    expect(frame('Strength')).toHaveTextContent('+3');
    expect(frame('Strength')).toHaveTextContent('16');
    expect(frame('Class Features')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Page 2' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());
    expect(document.title).toBe('Aria');
    expect(onMutation).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it.each([
    [path, 'Adamantine Armor (Uncommon) ×2'],
    [`${path}?lang=de`, 'Adamantrüstung (Ungewöhnlich) ×2'],
  ])('prints the rarity of an item as plain text at %s', async (at, text) => {
    const armor = { entry: 'dnd-2024:magic-item:adamantine-armor', quantity: 2 };
    setUp({ at, play: { inventory: { armor, coin: { name: 'Lucky coin', quantity: 1 } } } });

    const items = await screen.findAllByText(text);
    expect(items.every((item) => item.childElementCount === 0)).toBe(true);
    expect(screen.getAllByText('Lucky coin').length).toBeGreaterThan(0);
  });

  it('joins copies in the same state and marks an equipped one once', async () => {
    const armor = { entry: 'dnd-2024:magic-item:adamantine-armor', quantity: 1 };
    const inventory = { worn: { ...armor, quantity: 2, equipped: true }, spare: armor };
    const derived = { ...stats, inventory };
    setUp({
      play: { inventory },
      host: {
        deriveStats: vi.fn(() => Promise.resolve(derived)),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
      character: {
        calculation: {
          __typename: 'CharacterCalculation',
          pluginVersion: dnd.manifest.version,
          stats: JSON.stringify(derived),
          rolls: JSON.stringify(rolls),
        },
      },
    });

    await screen.findAllByText('Adamantine Armor (Uncommon) ×2');
    const lines = screen.getAllByText(/^Adamantine Armor/).map((line) => line.textContent);
    const [equipped, spares] = ['Adamantine Armor (Uncommon) · equipped', 'Adamantine Armor (Uncommon) ×2'];
    expect(new Set(lines)).toEqual(new Set([equipped, spares]));
    expect(lines.filter((line) => line === equipped)).toHaveLength(lines.filter((line) => line === spares).length);
  });

  it('marks the state of a copy after that it is equipped', async () => {
    const itemState = { id: 'bonded', label: { en: 'Bonded' }, title: { en: 'Bonds' } };
    const sections = dnd.pack.sheet!.sections.map((section) => ({
      ...section,
      fields: section.fields?.map((field) => (field.widget === 'inventory' ? { ...field, itemState } : field)),
    }));
    const bundle = { ...dnd, pack: { ...dnd.pack, sheet: { ...dnd.pack.sheet!, sections } } };
    const armor = { entry: 'dnd-2024:magic-item:adamantine-armor', quantity: 1 };
    const inventory = {
      worn: { ...armor, quantity: 3, equipped: true, states: { bonded: true } },
      spare: { ...armor, states: { bonded: false } },
    };
    const derived = { ...stats, inventory };
    setUp({
      bundle,
      play: { inventory },
      host: {
        deriveStats: vi.fn(() => Promise.resolve(derived)),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
      character: {
        calculation: {
          __typename: 'CharacterCalculation',
          pluginVersion: dnd.manifest.version,
          stats: JSON.stringify(derived),
          rolls: JSON.stringify(rolls),
        },
      },
    });

    await screen.findAllByText('Adamantine Armor (Uncommon) ×3');
    const lines = screen.getAllByText(/^Adamantine Armor/).map((line) => line.textContent);

    expect(new Set(lines)).toEqual(
      new Set(['Adamantine Armor (Uncommon) · equipped · Bonded', 'Adamantine Armor (Uncommon) ×3']),
    );
  });

  it('marks proficiency and expertise differently', async () => {
    setUp();
    await findSheet();

    const strength = frame('Strength');
    expect(within(strength).getByRole('img', { name: 'proficient' })).toBeInTheDocument();
    expect(within(strength).getByRole('img', { name: 'expertise' })).toBeInTheDocument();
    expect(strength).toHaveTextContent('+7');
  });

  it('prints the short form at the value and the reason once', async () => {
    const circumstance = {
      tone: 'unfavorable' as const,
      label: 'Disadvantage',
      short: 'D',
      reason: 'No training with Leather Armor',
    };
    const marked = rolls.map((roll, index) => (index < 4 ? { ...roll, circumstance } : roll));
    const { container } = setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve(stats)),
        describeRolls: vi.fn(() => Promise.resolve(marked)),
      },
      character: {
        calculation: {
          __typename: 'CharacterCalculation',
          pluginVersion: dnd.manifest.version,
          stats: JSON.stringify(stats),
          rolls: JSON.stringify(marked),
        },
      },
    });
    await findSheet();

    expect(frame('Strength')).toHaveTextContent('+5D');
    const marks = screen.getByRole('list', { name: 'Marks' });
    expect(marks).toHaveTextContent('D Disadvantage: No training with Leather Armor');
    expect(within(marks).getAllByRole('listitem')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('prints neither the DC nor the separate damage of an impossible save', async () => {
    const circumstance = {
      tone: 'impossible' as const,
      label: 'Not possible',
      short: 'X',
      reason: 'No training with Leather Armor',
    };
    const flame = { entry: 'dnd-2024:spell:flame', label: 'Flame', circumstance };
    const marked: RollDescription[] = [
      ...rolls.slice(0, 2),
      { ...flame, id: 'flame-save', type: 'save', text: 'DC 13 DEX' },
      { ...flame, id: 'flame-damage', type: 'damage', text: '1d8 Radiant' },
    ];
    setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve(stats)),
        describeRolls: vi.fn(() => Promise.resolve(marked)),
      },
    });
    const sheet = await findSheet();

    expect(within(sheet).getByRole('row', { name: /^Flame/ })).toHaveTextContent('X');
    expect(sheet).not.toHaveTextContent('DC 13 DEX');
    expect(sheet).not.toHaveTextContent('1d8 Radiant');
  });

  it.each([
    ['labels a hint of the plugin when it applies', { inactiveFeatures: { en: 'Still Water (only without armor)' } }],
    ['prints no label without a hint', {}],
  ])('%s', async (_, hint) => {
    const texts = { ...stats.texts, ...hint };
    setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ ...stats, texts })),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
    });

    const sheet = await findSheet();

    const shown = 'inactiveFeatures' in hint ? 1 : 0;
    expect(within(sheet).queryAllByText('Worn Armor & Inactive Features')).toHaveLength(shown);
    expect(within(sheet).queryAllByText('Still Water (only without armor)')).toHaveLength(shown);
  });

  it('leaves what changes at the table blank', async () => {
    setUp({ play: { used: { hitPoints: 11 }, values: { 'hitPoints.temp': 6 } } });
    await findSheet();

    const hitPoints = frame('Hit Points');
    expect(hitPoints).toHaveTextContent('28');
    expect(hitPoints).not.toHaveTextContent('17');
    expect(hitPoints).not.toHaveTextContent('6');
  });

  const paperOf = (element: Element) => element.closest('[data-print-paper]')!.getAttribute('data-print-paper');

  it.each([
    ['A4 without a choice', path, null, 'A4', 'a4'],
    ['the preferred paper', path, 'letter', 'Letter', 'letter'],
    ['the paper of the address over the preference', `${path}?paper=a4`, 'letter', 'A4', 'a4'],
    ['the preference when the address names no paper it knows', `${path}?paper=a5`, 'letter', 'Letter', 'letter'],
  ])('prints on %s', async (_, at, preferred, checked, format) => {
    if (preferred) {
      window.localStorage.setItem('dm-tool-paper-format', preferred);
    }
    setUp({ at });

    expect(paperOf(await findSheet())).toBe(format);
    expect(screen.getByRole('radio', { name: checked })).toBeChecked();
  });

  it('switches the paper of this print only', async () => {
    const user = userEvent.setup();
    const { router, onMutation } = setUp();
    await findSheet();

    await user.click(screen.getByRole('radio', { name: 'Letter' }));

    expect(paperOf(await findSheet())).toBe('letter');
    expect(router.state.location.search).toBe('?paper=letter');
    await user.click(screen.getByRole('radio', { name: 'A4' }));
    expect(router.state.location.search).toBe('');
    expect(onMutation).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('dm-tool-paper-format')).toBeNull();
  });

  it('prints in German without changing the language of the app', async () => {
    const user = userEvent.setup();
    const { router } = setUp();
    await findSheet();

    await user.click(screen.getByRole('radio', { name: 'Deutsch' }));

    expect(await screen.findByRole('region', { name: 'Seite 1' })).toBeInTheDocument();
    expect(frame('Stärke')).toHaveTextContent('Rettungswurf');
    expect(frame('Bewegungsrate')).toHaveTextContent('9 Meter');
    expect(screen.getByText('3W8')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?lang=de');
    expect(await screen.findByRole('button', { name: 'Print' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');

    await user.click(screen.getByRole('radio', { name: 'English' }));
    expect(router.state.location.search).toBe('');
  });

  it.each([
    ['the print layout', dnd],
    ['the sections of the sheet', { ...dnd, pack: { ...dnd.pack, print: undefined } }],
  ])('keeps the measures a player wrote in %s', async (_, bundle) => {
    const state = { ...hero, data: { details: { backstory: 'I am 6 feet tall' } } };
    setUp({ at: `${path}?lang=de`, bundle, character: { state: JSON.stringify(state) } });

    expect((await screen.findAllByText('I am 6 feet tall')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/1[.,]8 meters/)).not.toBeInTheDocument();
  });

  it('prints every attack and spell of the character on the two pages', async () => {
    setUp();
    await findSheet();

    expect(screen.getByText('Blade 7')).toBeInTheDocument();
    expect(screen.getByText('Tide 31')).toBeInTheDocument();
    expect(screen.getAllByText('Blade 0')).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Page 3' })).not.toBeInTheDocument();
    expect(screen.queryByText(/in the digital sheet/)).not.toBeInTheDocument();
  });

  it('puts the attribution inside the last page', async () => {
    setUp();

    await findSheet();

    const last = screen.getByRole('region', { name: 'Page 2' });
    expect(within(last).getByText(/System Reference Document/)).toBeInTheDocument();
    expect(screen.getAllByText(/System Reference Document/)).toHaveLength(1);
  });

  it('fills the spell table from the view of the plugin', async () => {
    const fact = (id: string) => ({ id, label: { en: id }, path: `cast.${id}` });
    const badge = (id: string) => ({ id, label: { en: id }, path: `cast.${id}` });
    const spell = {
      facts: ['castingTime', 'range', 'duration'].map(fact),
      badges: ['ritual', 'material'].map(badge),
    };
    const cast = { castingTime: 'Dusk, or dawn', range: '60 ft', duration: 'One tide', ritual: true, material: true };
    setUp({
      bundle: { ...dnd, pack: { ...dnd.pack, entryViews: { spell } } },
      compendium: [singer, ...tides.map((entry) => ({ ...entry, data: JSON.stringify({ cast }) }))],
    });
    await findSheet();

    const row = screen.getByText('Tide 01').closest('tr')!;
    expect(row).toHaveTextContent('Dusk');
    expect(row).not.toHaveTextContent('dawn');
    expect(row).toHaveTextContent('60 ft');
    expect(row).toHaveTextContent('One tide');
    expect(
      within(row)
        .getAllByRole('img')
        .map((mark) => mark.getAttribute('aria-label')),
    ).toEqual(['Ritual', 'Material component']);
  });

  it('waits for the calculation before it can be printed', async () => {
    const calculation = deferred<DerivedStats>();
    setUp({
      character: { calculation: null },
      host: {
        deriveStats: vi.fn(() => calculation.promise),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
    });

    expect(await screen.findByRole('button', { name: 'Print' })).toBeDisabled();
    calculation.resolve(stats);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());
  });

  it('prints only the name of a locked option and does not ask the plugin', async () => {
    const harbor = 'dnd-2024:background:harbor-hand';
    const withHarbor = <T extends { entries?: readonly object[] }>(of: T) => ({
      ...of,
      entries: [...(of.entries ?? []), { id: harbor }],
    });
    const locked = entryFixture({ id: harbor, type: 'background', name: 'Harbor Hand', facets: [] });
    const { host } = setUp({
      compendium: [{ ...locked, restricted: true, description: null, data: null }, singer, ...tides],
      character: {
        state: JSON.stringify(withHarbor(hero)),
        calculation: {
          __typename: 'CharacterCalculation',
          pluginVersion: testBundle('dnd-2024').manifest.version,
          stats: JSON.stringify(withHarbor(stats)),
          rolls: JSON.stringify(rolls),
        },
        lockedOptions: [
          {
            __typename: 'LockedOption',
            entryId: harbor,
            name: 'Harbor Hand',
            books: ['Sample Handbook'],
            isChosen: true,
            isItem: false,
          },
        ],
      },
    });
    await findSheet();

    expect(screen.getAllByText('Harbor Hand').length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: 'Page 1' })).toHaveTextContent('28');
    expect(host.deriveStats).not.toHaveBeenCalled();
    expect(host.describeRolls).not.toHaveBeenCalled();
  });

  it('prints the sections of the sheet when the system has no print layout', async () => {
    const bundle = testBundle('mausritter');
    const { container } = setUp({
      bundle,
      compendium: [],
      character: {
        state: JSON.stringify({ systemId: 'mausritter', level: 1, values: { str: 9 }, choices: {}, entries: [] }),
        calculation: null,
      },
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ values: { str: 9 }, resources: {} })),
        describeRolls: vi.fn(() => Promise.resolve([])),
      },
    });

    const sheet = await screen.findByRole('region', { name: 'Character sheet' });
    expect(within(sheet).getByRole('heading', { name: 'Aria' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('9');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());
    await expectNoAxeViolations(container);
  });

  it('prints the slots and the plain list of a plugin with a table of entries in its print layout', async () => {
    const choir = testBundleWithPackEntries('ember-choir');
    const block = { y: 0, width: 300, height: 400 };
    const bundle: PluginBundle = {
      ...choir,
      pack: {
        ...choir.pack,
        sheet: {
          ...choir.pack.sheet!,
          print: {
            pages: [
              {
                width: 600,
                height: 800,
                blocks: [
                  {
                    ...block,
                    id: 'uses',
                    x: 0,
                    parts: [
                      { kind: 'slots', fields: [{ id: 'first', label: { en: 'Breath slots' }, bind: 'values.voice' }] },
                    ],
                  },
                  { ...block, id: 'known', x: 300, parts: [{ kind: 'entries', bind: 'entries.verse' }] },
                ],
              },
            ],
          },
        },
      },
    };
    const singer = {
      systemId: 'ember-choir',
      level: 1,
      values: { voice: 3, grit: 1 },
      choices: { 'ember-choir:calling:cantor#verses-first': { entries: ['ember-choir:verse:quiet-watch'] } },
      entries: [{ id: 'ember-choir:calling:cantor' }],
    };
    setUp({
      bundle,
      bundles: [bundle],
      compendium: [],
      host: {},
      character: { state: JSON.stringify(singer), calculation: null },
    });

    const page = await findSheet();
    expect(page).toHaveTextContent('Quiet watch');
    expect(page).toHaveTextContent('Breath slots3');
    expect(within(page).queryByRole('columnheader', { name: 'Hit or DC' })).not.toBeInTheDocument();
  });

  it('does not print a character that is not finished', async () => {
    setUp({ character: { status: 'DRAFT', state: null, calculation: null } });

    expect(await screen.findByText('This character is not finished yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });
});

const watch = testBundleWithPackEntries('cinder-watch');
const warden: CharacterDraft = {
  systemId: 'cinder-watch',
  level: 1,
  values: { might: 2, quickness: 1 },
  choices: {
    'cinder-watch:calling:warden#drills': { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
    'create#watchword': { options: ['steady'] },
    'create#home': { options: ['tower'] },
  },
  entries: [{ id: 'cinder-watch:calling:warden' }],
};
const watchTools = 4;
const actionNames = [
  'Fire hook',
  'Ember sling',
  'Roof hatchet',
  'Smoke pot',
  'Ash sweep',
  'Keep low',
  'Raise the alarm',
  'Catch your breath',
  'Whistle code',
  'Rally',
  'Riposte',
  'Kindle',
  'Read the smoke',
  'Old bell song',
  'Signal flare',
];

function setUpWatch({ at = path, bundle = watch, play = {} as CharacterPlay } = {}) {
  return setUp({
    at,
    bundle,
    play,
    compendium: [],
    bundles: [bundle],
    host: {},
    character: { state: JSON.stringify(warden), calculation: null },
  });
}

const impossible = { tone: 'impossible' as const, label: 'Not possible', short: 'X', reason: 'No free hand' };

function layOutLines() {
  const rect = (bottom: number, height = bottom) => ({ top: 0, bottom, height, right: 0 }) as DOMRect;
  const heightOf = (element: Element) => 20 * Math.max(1, Math.ceil((element.textContent ?? '').length / 100));
  const heightUpTo = (elements: Element[], last: number) =>
    elements.slice(0, last).reduce((total, element) => total + heightOf(element), 0);
  const blockHeight = 100;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const { parentElement, tagName } = this;
    const siblings = [...(parentElement?.children ?? [])];
    if (tagName === 'LI' && parentElement?.tagName === 'UL') {
      return rect(heightUpTo(siblings, siblings.indexOf(this) + 1), heightOf(this));
    }
    if (tagName === 'TR' && parentElement?.tagName === 'TBODY') {
      return rect(20 * (siblings.indexOf(this) + 2), 20);
    }
    if (tagName === 'UL') {
      return rect(this.hasAttribute('data-natural') ? heightUpTo([...this.children], Infinity) : blockHeight);
    }
    if (this.matches('[data-fit="table"]')) {
      return rect(blockHeight);
    }
    if (tagName === 'TABLE') {
      return rect(20 * this.querySelectorAll('tr').length);
    }
    return rect(this.matches('[data-footer]') ? 20 * this.querySelectorAll('li').length : 0);
  });
}

const moreThan = (text: HTMLElement) => Number(/\d+/.exec(text.textContent!)![0]);

async function findPrintable() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());
}

describe('Printing what does not fit', () => {
  beforeEach(layOutLines);
  afterEach(() => vi.restoreAllMocks());

  it('leaves out attacks and spells by a note in their table that counts them', async () => {
    setUp();
    await findPrintable();

    const entries = (name: string) =>
      within(screen.getByText(name).closest('table')!)
        .getAllByRole('row')
        .slice(1)
        .filter((row) => /Blade|Tide/.test(row.textContent!));
    const [attacks, spellNote] = screen.getAllByText(/more in the digital sheet$/);
    expect(entries('Blade 0').length + moreThan(attacks!)).toBe(8);
    expect(entries('Tide 00').length + moreThan(spellNote!)).toBe(spells.length);
    expect(screen.queryByText('Blade 7')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Page 3' })).not.toBeInTheDocument();
  });

  it('counts the entry that every character has in the note', async () => {
    const print = watch.pack.sheet!.print!;
    const prefix = { en: 'Kept in the tower. '.repeat(40) };
    const pages = print.pages.map((page) => ({
      ...page,
      blocks: page.blocks.map((block) => ({
        ...block,
        parts: block.parts.map((part) => (part.kind === 'entries' ? { ...part, prefix } : part)),
      })),
    }));
    setUpWatch({
      bundle: { ...watch, pack: { ...watch.pack, sheet: { ...watch.pack.sheet!, print: { ...print, pages } } } },
    });
    await findPrintable();

    const block = screen.getByRole('region', { name: 'Tools' });
    expect(within(block).getAllByRole('listitem')).toHaveLength(1);
    expect(moreThan(within(block).getByText(/more in the digital sheet$/))).toBe(watchTools + 1);
  });
});

describe('Printing the actions of a character', () => {
  afterEach(() => vi.restoreAllMocks());

  it('prints the actions that fit in their order and counts all others in a note on the block', async () => {
    layOutLines();
    const { container } = setUpWatch({ at: `${path}?actions=limited` });
    await findPrintable();

    const block = screen.getByRole('region', { name: 'Actions' });
    const shown = [...block.querySelectorAll('li strong:first-child')].map((name) => name.textContent);
    const note = within(block).getByText(/more in the digital sheet$/);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length + moreThan(note)).toBe(actionNames.length);
    expect(shown[0]).toBe('Fire hook');
    expect(screen.queryByText('Old bell song')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Page 2' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('writes the note in the language of the print', async () => {
    layOutLines();
    setUpWatch({ at: `${path}?lang=de` });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());

    const block = screen.getByRole('region', { name: 'Aktionen' });
    expect(within(block).getByText(/^\d+ weitere im digitalen Bogen$/)).toBeInTheDocument();
  });

  it('prints rolls, texts and empty uses with their rest', async () => {
    setUpWatch({ play: { used: { breath: 2, sparks: 5 } } });
    await findPrintable();

    const rowOf = (name: string) => screen.getByText(name, { selector: 'li strong' }).closest('li')!;
    const itemOf = (name: string) => within(rowOf(name));
    expect(rowOf('Fire hook')).toHaveTextContent(
      /Fire hook.*Action.*Attack \+4.*Damage .*A long pole with an iron claw/,
    );
    expect(rowOf('Ember sling')).toHaveTextContent('60/180 ft., One hand');
    expect(itemOf('Riposte').getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Marks' })).toHaveTextContent('Nobody has attacked you this round.');
    expect(rowOf('Whistle code')).toHaveTextContent('Breath');
    expect(rowOf('Whistle code')).toHaveTextContent('· Breather');
    expect(itemOf('Whistle code').getByRole('img', { name: '3' }).childElementCount).toBe(3);
    expect(rowOf('Kindle')).toHaveTextContent(/SparksChosen: Fire hook, Ember sling\.12· Night's rest/);
    expect(itemOf('Kindle').queryByRole('img')).not.toBeInTheDocument();
  });

  it.each([
    ['en' as const, "· Breather: 1 · Night's rest: all"],
    ['de' as const, '· Verschnaufpause: 1 · Nachtruhe: alles'],
  ])('prints every rest with its amount for uses that come back in part, in %s', async (language, printed) => {
    const actions = [{ id: 'rally', label: { en: 'Rally' }, resource: 'calls' }];
    const recharges = [
      { rest: 'breather', amount: 1 },
      { rest: 'night', amount: 'all' as const },
    ];
    setUp({
      at: `${path}?lang=${language}`,
      bundle: watch,
      bundles: [watch],
      compendium: [],
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ values: {}, resources: { calls: { max: 3, recharges } }, actions })),
        describeRolls: vi.fn(() => Promise.resolve([])),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });

    const row = (await screen.findByText('Rally', { selector: 'li strong' })).closest('li');
    expect(row).toHaveTextContent(printed);
  });

  it.each([
    ['en' as const, 'Harbor calls'],
    ['de' as const, 'Hafenrufe'],
  ])('prints the name a content pack gives a use, in %s', async (language, name) => {
    const actions = [{ id: 'rally', label: { en: 'Rally' }, resource: 'harborCalls' }];
    setUp({
      at: `${path}?lang=${language}`,
      bundle: watch,
      bundles: [watch],
      compendium: [],
      packValues: { harborCalls: { label: { en: 'Harbor calls', de: 'Hafenrufe' } } },
      host: {
        deriveStats: vi.fn(() =>
          Promise.resolve({ values: {}, resources: { harborCalls: { max: 3, recharge: 'breather' } }, actions }),
        ),
        describeRolls: vi.fn(() => Promise.resolve([])),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });

    const row = (await screen.findByText('Rally', { selector: 'li strong' })).closest('li');
    await waitFor(() => expect(row).toHaveTextContent(name));
    expect(row).not.toHaveTextContent('harborCalls');
  });

  it.each([
    ['every roll', undefined, 'Attack +5Damage 1d6+3Attack +4Damage 1d6+1Damage 1d10'],
    ['the other rolls when one is impossible', impossible, 'Attack +5Damage 1d6+3Attack —XDamage —Damage 1d10'],
  ])('prints the damage of %s directly after its roll', async (_, circumstance, printed) => {
    const actions = [{ id: 'flurry', label: { en: 'Flurry' }, rolls: ['main', 'burn', 'off'] }];
    const attacks: RollDescription[] = [
      { id: 'main', type: 'attack', text: '+5', damage: [{ id: 'main-hit', type: 'damage', text: '1d6+3' }] },
      {
        id: 'off',
        type: 'attack',
        text: '+4',
        damage: [{ id: 'off-hit', type: 'damage', text: '1d6+1' }],
        circumstance,
      },
      { id: 'burn', type: 'damage', text: '1d10' },
    ];
    setUp({
      bundle: watch,
      bundles: [watch],
      compendium: [],
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ values: {}, resources: {}, actions })),
        describeRolls: vi.fn(() => Promise.resolve(attacks)),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });
    await findPrintable();

    expect(screen.getByText('Flurry', { selector: 'li strong' }).closest('li')).toHaveTextContent(printed);
  });

  it('writes actions and attacks without the fields of API 1.27 as before', async () => {
    const actions = [
      { id: 'bow', label: { en: 'Bow' }, rolls: ['shot'], properties: { en: 'Two hands' } },
      { id: 'torch', label: { en: 'Torch' }, rolls: ['swing'], description: { en: 'Burns for an hour.' } },
      { id: 'ward', label: { en: 'Ward' } },
    ];
    const damage = [
      { id: 'cut', type: 'damage' as const, text: '1d8+3' },
      { id: 'fire', type: 'damage' as const, text: '1d6 Fire' },
    ];
    setUp({
      bundle: watch,
      bundles: [watch],
      compendium: [],
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ values: {}, resources: {}, actions })),
        describeRolls: vi.fn(() =>
          Promise.resolve<RollDescription[]>([
            { id: 'shot', type: 'attack', text: '+5', damage },
            { id: 'swing', type: 'attack', text: '+2', notes: 'Light', damage, circumstance: impossible },
          ]),
        ),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });
    await findPrintable();

    const block = within(screen.getByRole('region', { name: 'Actions' }));
    expect(block.getAllByRole('listitem').map((item) => item.textContent)).toMatchInlineSnapshot(`
      [
        "BowAttack +5Damage 1d8+3 + 1d6 FireTwo hands",
        "TorchAttack —XDamage —LightBurns for an hour.",
        "Ward",
      ]
    `);
  });

  it('writes the damage of the attack table without the fields of API 1.27 as before', async () => {
    const attacks: RollDescription[] = [
      {
        entry: 'dnd-2024:weapon:bow',
        id: 'shot',
        type: 'attack',
        label: 'Bow',
        text: '1d20+5',
        modifier: 5,
        damage: [
          { id: 'cut', type: 'damage', text: '1d8+3' },
          { id: 'fire', type: 'damage', text: '1d6 Fire' },
        ],
      },
      { entry: 'dnd-2024:weapon:net', id: 'net', type: 'attack', label: 'Net', text: '1d20+1', modifier: 1 },
    ];
    setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve(stats)),
        describeRolls: vi.fn(() => Promise.resolve(attacks)),
      },
    });
    const sheet = await findSheet();

    expect(['Bow', 'Net'].map((name) => within(sheet).getByRole('row', { name: new RegExp(`^${name}`) }).textContent))
      .toMatchInlineSnapshot(`
      [
        "Bow+51d8+3 + 1d6 Fire",
        "Net+1",
      ]
    `);
  });

  it('prints range, names of marks and alternative damage', async () => {
    const marks = [
      { label: { en: 'Heavy' }, entry: 'dnd-2024:rule:heavy' },
      { label: { en: 'Loud' }, description: { en: 'Everybody hears it.' } },
    ];
    const damage: RollDescription[] = [
      { id: 'one', type: 'damage', text: '1d8+3' },
      { id: 'two', type: 'damage', text: '1d10+3', label: 'Two-handed', alternative: true },
    ];
    setUp({
      bundle: watch,
      bundles: [watch],
      compendium: [],
      host: {
        deriveStats: vi.fn(() =>
          Promise.resolve({
            values: {},
            resources: {},
            actions: [
              { id: 'axe', label: { en: 'Axe' }, rolls: ['hew'], range: { en: '5 ft.' }, marks },
              { id: 'bow', label: { en: 'Bow' }, range: { en: '60 ft.' }, properties: { en: 'Two hands' } },
            ],
          }),
        ),
        describeRolls: vi.fn(() =>
          Promise.resolve<RollDescription[]>([{ id: 'hew', type: 'attack', text: '+5', damage, notes: 'Reach' }]),
        ),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });
    await findPrintable();

    const block = within(screen.getByRole('region', { name: 'Actions' }));
    expect(block.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'AxeAttack +5Damage 1d8+3 / Two-handed 1d10+35 ft., Reach, Heavy, Loud',
      'Bow60 ft., Two hands',
    ]);
  });

  function setUpActions(actions: NonNullable<DerivedStats['actions']>) {
    setUp({
      bundle: watch,
      bundles: [watch],
      compendium: [],
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ values: {}, resources: {}, actions })),
        describeRolls: vi.fn(() => Promise.resolve([])),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });
  }

  const saga = 'The watch remembers every fire. '.repeat(30).trim();

  it('shortens a description at a word before it leaves an entry out', async () => {
    layOutLines();
    setUpActions([
      { id: 'saga', label: { en: 'Saga' }, description: { en: saga } },
      { id: 'bow', label: { en: 'Bow' } },
    ]);
    await findPrintable();

    const block = within(screen.getByRole('region', { name: 'Actions' }));
    const description = block.getByText(/…$/).textContent!.slice(0, -1);
    expect(saga.startsWith(`${description} `) || saga.startsWith(`${description}.`)).toBe(true);
    expect(description.length).toBeGreaterThan(200);
    expect(block.getByText('Saga')).toBeInTheDocument();
    expect(block.getByText('Bow')).toBeInTheDocument();
    expect(block.queryByText(/in the digital sheet/)).not.toBeInTheDocument();
  });

  it('counts an entry that does not fit even when its texts are short', async () => {
    layOutLines();
    const actions = Array.from({ length: 12 }, (_, index) => ({ id: `drill-${index}`, label: { en: `D${index}` } }));
    setUpActions(actions);
    await findPrintable();

    const block = within(screen.getByRole('region', { name: 'Actions' }));
    expect(block.getByText('8 more in the digital sheet')).toBeInTheDocument();
    expect(block.getAllByRole('listitem')).toHaveLength(5);
  });

  it('keeps the marks to an eighth of the page and counts the others in the same note', async () => {
    layOutLines();
    const actions = [{ id: 'flurry', label: { en: 'Flurry' }, rolls: Array.from({ length: 9 }, (_, i) => `r${i}`) }];
    const marked: RollDescription[] = actions[0]!.rolls.map((id, index) => ({
      id,
      type: 'attack',
      text: '+5',
      circumstance: { ...impossible, short: `X${index}` },
    }));
    setUp({
      bundle: watch,
      bundles: [watch],
      compendium: [],
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ values: {}, resources: {}, actions })),
        describeRolls: vi.fn(() => Promise.resolve(marked)),
      },
      character: { state: JSON.stringify(warden), calculation: null },
    });
    await findPrintable();

    const marks = within(screen.getByRole('list', { name: 'Marks' }));
    const items = marks.getAllByRole('listitem');
    const note = marks.getByText(/more in the digital sheet$/);
    expect(items.length - 1 + moreThan(note)).toBe(marked.length);
    expect(items.length).toBeLessThanOrEqual(6);
    expect(screen.getByRole('region', { name: 'Page 1' })).toContainElement(items[0]!);
  });

  it('leaves out a section of the area preview without a print layout', async () => {
    const sheet = { ...watch.pack.sheet!, print: undefined };
    const beside: SheetSection = { ...sheet.sections[0]!, id: 'beside', label: { en: 'Beside' }, area: 'preview' };
    setUpWatch({
      bundle: { ...watch, pack: { ...watch.pack, sheet: { ...sheet, sections: [beside, ...sheet.sections] } } },
    });
    await findPrintable();

    expect(screen.getByText(sheet.sections[0]!.label.en!)).toBeInTheDocument();
    expect(screen.queryByText('Beside')).not.toBeInTheDocument();
  });

  it('prints them in the sections of the sheet without a print layout', async () => {
    const bundle = { ...watch, pack: { ...watch.pack, sheet: { ...watch.pack.sheet!, print: undefined } } };
    const { container } = setUpWatch({ bundle });
    await findPrintable();

    const actions = within(screen.getByRole('list', { name: 'Actions' }));
    expect(actions.getAllByRole('listitem')).toHaveLength(actionNames.length);
    expect(screen.getByRole('list', { name: 'Marks' })).toHaveTextContent('The smoke hides your mark.');
    await expectNoAxeViolations(container);
  });
});

describe('Printing the spell cards of a character', () => {
  it('prints a card per open spell and counts the locked ones', async () => {
    const locked = tides.map((entry, index) =>
      index === 3 ? { ...entry, restricted: true, description: null, data: null } : entry,
    );
    const { container, onMutation } = setUp({ at: `${path}/spells`, compendium: [singer, ...locked] });

    expect(await screen.findAllByRole('article')).toHaveLength(31);
    expect(await screen.findByText('1 locked entry is not printed')).toBeInTheDocument();
    expect(screen.queryByText('Tide 03')).not.toBeInTheDocument();
    expect(onMutation).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('names the locked spells it does not print, but not one the server does not know', async () => {
    const compendium = tides
      .slice(0, 31)
      .map((entry, index) => (index === 5 || index === 3 ? { ...entry, restricted: true } : entry));
    setUp({ at: `${path}/spells`, compendium: [singer, ...compendium] });

    expect(await screen.findAllByRole('article')).toHaveLength(29);
    const notice = (await screen.findByText('3 locked entries are not printed')).closest('[role="status"]');
    expect(notice).toHaveTextContent('Tide 03, Tide 05');
    expect(notice).not.toHaveTextContent('Tide 31');
    expect(document.body).not.toHaveTextContent('The sea answers call 3.');
  });

  it('names the spells when all of them are locked', async () => {
    const locked = tides.slice(0, 2).map((entry) => ({ ...entry, restricted: true }));
    setUp({ at: `${path}/spells`, compendium: [singer, ...locked] });

    expect(await screen.findByText('All these entries are locked')).toBeInTheDocument();
    expect(screen.getByText(/Tide 00, Tide 01/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('The sea answers');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });

  it.each([
    { whose: 'the character of someone else', viewerIsOwner: false },
    { whose: 'an own character', viewerIsOwner: true },
  ])('asks for the cards of $whose with includeOwnBooks $viewerIsOwner', async ({ viewerIsOwner }) => {
    const { fetchGraphQL } = setUp({ at: `${path}/spells`, character: { viewerIsOwner } });

    await screen.findByRole('article', { name: 'Tide 00' });

    expect(fetchGraphQL).toHaveBeenCalledWith(
      expect.objectContaining({
        query: expect.stringContaining('query printCharacterSpellsQuery(') as unknown,
        variables: expect.objectContaining({ includeOwnBooks: viewerIsOwner }) as unknown,
      }),
    );
  });

  it('takes a spell of the free rules from the plugin when the server does not have it', async () => {
    const entries = [{ id: 'dnd-2024:spell:bless', level: 1 }];
    setUp({
      at: `${path}/spells?lang=de`,
      character: { calculation: null },
      host: { deriveStats: vi.fn(() => Promise.resolve({ ...stats, entries })) },
    });

    const card = await screen.findByRole('article', { name: 'Segnen' });
    expect(card).toHaveTextContent('9 Meter');
    expect(screen.getByText(/System Reference Document 5\.2\.1/)).toBeInTheDocument();
    expect(screen.queryByText(/nicht gedruckt/)).not.toBeInTheDocument();
  });

  it('takes the view of a spell that exists only in the plugin from its pack', async () => {
    const badges = [{ id: 'blessed', label: { en: 'Blessed' }, path: 'concentration' }];
    setUp({
      at: `${path}/spells`,
      bundle: { ...dnd, pack: { ...dnd.pack, entryViews: { spell: { badges } } } },
      character: { calculation: null },
      host: { deriveStats: vi.fn(() => Promise.resolve({ ...stats, entries: [{ id: 'dnd-2024:spell:bless' }] })) },
    });

    const card = await screen.findByRole('article', { name: 'Bless' });
    expect(card).toHaveTextContent('Blessed');
    expect(card).not.toHaveTextContent('Concentration ·');
  });

  it('says when there are no spells', async () => {
    setUp({
      at: `${path}/spells`,
      host: { deriveStats: vi.fn(() => Promise.resolve({ ...stats, entries: [] })) },
    });

    expect(await screen.findByText('This character has no spells')).toBeInTheDocument();
  });

  it('says when the rule system cannot calculate the character', async () => {
    setUp({
      at: `${path}/spells`,
      host: { deriveStats: vi.fn(() => Promise.reject(new Error('Broken'))) },
    });

    expect(await screen.findByText('The rule system could not calculate this character')).toBeInTheDocument();
    expect(screen.queryByText('This character has no spells')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });
});

describe('The print items of a character', () => {
  it('are offered to a player who can edit it', async () => {
    const user = userEvent.setup();
    setUp({ at: '/campaigns/campaign-1/characters' });

    await user.click(await screen.findByRole('button', { name: 'Actions for Aria' }));

    expect(await screen.findByRole('menuitem', { name: 'Print character sheet' })).toHaveAttribute('href', path);
    expect(screen.getByRole('menuitem', { name: 'Print spell cards' })).toHaveAttribute('href', `${path}/spells`);
  });

  it('are missing for a player who cannot edit it', async () => {
    setUp({ at: '/campaigns/campaign-1/characters', character: { viewerCanEdit: false } });

    expect(await screen.findByRole('link', { name: 'Aria' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Actions for Aria' })).not.toBeInTheDocument();
  });

  it('are missing for a draft', async () => {
    const user = userEvent.setup();
    setUp({ at: '/campaigns/campaign-1/characters', character: { status: 'DRAFT', state: null } });

    await user.click(await screen.findByRole('button', { name: 'Actions for Aria' }));

    expect(await screen.findByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Print character sheet' })).not.toBeInTheDocument();
  });
});

describe('Printing what a character chose', () => {
  const note = { en: 'Chosen: [Hooked](entry:cinder-watch:trait:hooked).' };
  const noted: DerivedStats = {
    values: {},
    resources: { sparks: { max: 2, note } },
    entries: [{ id: 'cinder-watch:tool:fire-hook', note }, { id: 'cinder-watch:tool:sling' }],
    actions: [{ id: 'kindle', label: { en: 'Kindle' }, resource: 'sparks' }],
  };

  function setUpNoted(bundle = watch, compendium: EntryFixture[] = []) {
    setUp({
      bundle,
      bundles: [bundle],
      compendium,
      host: { deriveStats: vi.fn(() => Promise.resolve(noted)), describeRolls: vi.fn(() => Promise.resolve([])) },
      character: { state: JSON.stringify(warden), calculation: null },
    });
  }

  it('names it in plain text at the use and at the entry of the print layout', async () => {
    setUpNoted();
    await findPrintable();

    const actions = within(screen.getByRole('region', { name: 'Actions' }));
    expect(actions.getByRole('listitem')).toHaveTextContent('SparksChosen: Hooked.');
    const tools = within(screen.getByRole('region', { name: 'Tools' }));
    expect(tools.getByText('Fire hook').closest('li')).toHaveTextContent('· Chosen: Hooked.');
    expect(tools.getByText('Ember sling').closest('li')).not.toHaveTextContent('Chosen');
  });

  it('names it in the sections of the sheet without a print layout', async () => {
    setUpNoted({ ...watch, pack: { ...watch.pack, sheet: { ...watch.pack.sheet!, print: undefined } } });
    await findPrintable();

    expect(screen.getByText('Sparks', { selector: 'dt' }).parentElement).toHaveTextContent('Sparks2 · Chosen: Hooked.');
    expect(screen.getAllByText('Fire hook')[0]!.closest('li')).toHaveTextContent('Chosen: Hooked.');
  });

  it('leaves out the note of an entry from a closed book', async () => {
    const closed = entryFixture({
      id: 'cinder-watch:tool:fire-hook',
      systemId: 'cinder-watch',
      type: 'tool',
      name: 'Fire hook',
      restricted: true,
      data: null,
    });
    setUpNoted(watch, [closed]);
    await findPrintable();

    const tools = within(screen.getByRole('region', { name: 'Tools' }));
    expect(tools.getByText('Fire hook').closest('li')).not.toHaveTextContent('Chosen');
  });

  it('shortens a long note of a spell', async () => {
    const entries = stats.entries!.map((entry) =>
      entry.id === spells[0] ? { ...entry, note: { en: 'tide '.repeat(100) } } : entry,
    );
    setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ ...stats, entries })),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
    });

    expect(await screen.findByRole('row', { name: /Tide 00/ })).toHaveTextContent(/(tide ){15}tide…$/);
  });

  it('adds it to the notes of a spell', async () => {
    const entries = stats.entries!.map((entry) =>
      entry.id === spells[0] ? { ...entry, note: { en: 'Chosen: fire.' } } : entry,
    );
    setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ ...stats, entries })),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
    });

    expect(await screen.findByRole('row', { name: /Tide 00/ })).toHaveTextContent('Chosen: fire.');
  });
});
