import '@lorewyrm/design-system/tokens.css';

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, DerivedStats, PluginBundle, RollDescription } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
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
  scopeOf,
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
  at?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  play?: CharacterPlay;
  character?: Partial<CharacterFixture>;
  compendium?: EntryFixture[];
  host?: Partial<PluginHost>;
};

function setUp({
  at = path,
  locale,
  bundle = dnd,
  play = {},
  character = {},
  compendium = [singer, ...tides],
  host = {
    deriveStats: vi.fn(() => Promise.resolve(stats)),
    describeRolls: vi.fn(() => Promise.resolve(rolls)),
  },
}: SetUpOptions = {}) {
  const rulePlugin = rulePluginFixture(bundle);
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
    createPluginHost: () => createTestPluginHost([], host),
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

  it('prints without a scope when the plugin has no theme', async () => {
    setUp({ bundle: unthemed(dnd) });

    expect(scopeOf(await findSheet())).toBeNull();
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

  it('labels a hint of the plugin only when it applies', async () => {
    const texts = { ...stats.texts, inactiveFeatures: { en: 'Still Water (only without armor)' } };
    setUp({
      host: {
        deriveStats: vi.fn(() => Promise.resolve({ ...stats, texts })),
        describeRolls: vi.fn(() => Promise.resolve(rolls)),
      },
    });

    const sheet = await findSheet();

    expect(within(sheet).getByText('Inactive Features')).toBeInTheDocument();
    expect(within(sheet).getByText('Still Water (only without armor)')).toBeInTheDocument();
    expect(within(sheet).queryByText('Worn Armor')).not.toBeInTheDocument();
  });

  it('leaves what changes at the table blank', async () => {
    setUp({ play: { used: { hitPoints: 11 }, values: { 'hitPoints.temp': 6 } } });
    await findSheet();

    const hitPoints = frame('Hit Points');
    expect(hitPoints).toHaveTextContent('28');
    expect(hitPoints).not.toHaveTextContent('17');
    expect(hitPoints).not.toHaveTextContent('6');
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

  it('continues attacks and spells that do not fit on another page', async () => {
    setUp();
    await findSheet();

    const rest = screen.getByRole('region', { name: 'Continuation' });
    expect(within(rest).getByText('Blade 6')).toBeInTheDocument();
    expect(within(rest).getByText('Blade 7')).toBeInTheDocument();
    expect(within(rest).getByText('Tide 31')).toBeInTheDocument();
    expect(screen.getAllByText('Blade 0')).toHaveLength(1);
    expect(screen.getAllByText('Tide 30')).toHaveLength(1);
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
    const { host } = setUp({
      compendium: [{ ...singer, restricted: true, description: null, data: null }, ...tides],
      character: {
        lockedOptions: [
          {
            __typename: 'LockedOption',
            entryId: guild,
            name: 'Tide Singer',
            books: ['Sample Handbook'],
            isChosen: true,
            isItem: false,
          },
        ],
      },
    });
    await findSheet();

    expect(screen.getAllByText('Tide Singer').length).toBeGreaterThan(0);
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

  it('does not print a character that is not finished', async () => {
    setUp({ character: { status: 'DRAFT', state: null, calculation: null } });

    expect(await screen.findByText('This character is not finished yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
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
  it('are offered to a player who cannot edit it', async () => {
    const user = userEvent.setup();
    setUp({ at: '/campaigns/campaign-1/characters', character: { viewerCanEdit: false } });

    await user.click(await screen.findByRole('button', { name: 'Actions for Aria' }));

    expect(await screen.findByRole('menuitem', { name: 'Print character sheet' })).toHaveAttribute('href', path);
    expect(screen.getByRole('menuitem', { name: 'Print spell cards' })).toHaveAttribute('href', `${path}/spells`);
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('are missing for a draft', async () => {
    const user = userEvent.setup();
    setUp({ at: '/campaigns/campaign-1/characters', character: { status: 'DRAFT', state: null } });

    await user.click(await screen.findByRole('button', { name: 'Actions for Aria' }));

    expect(await screen.findByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Print character sheet' })).not.toBeInTheDocument();
  });
});
