import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import {
  type CharacterDraft,
  type Entry,
  type PluginBundle,
  pluginKey,
  type SheetField,
  type SheetSection,
} from '@lorewyrm/plugin-api';

import { type CompendiumPeek, CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { Locale } from '../i18n/locale';
import type { PluginHost } from '../rule-engine/plugin-host';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { createRuleEntries, type RuleEntryLoader } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { Providers } from '../test/render-app';
import { stubElementWidth } from '../test/stub-element-width';
import { createTestPluginHost, testBundle, testBundleWithPackEntries } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';

const fighter: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }, { id: 'dnd-2024:armor:chain-mail', as: 'equipped' }],
};
const mouse: CharacterDraft = {
  systemId: 'mausritter',
  values: { str: 9, dex: 8, wil: 7, hp: 4 },
  choices: {},
  entries: [
    { id: 'mausritter:body:mouse' },
    { id: 'mausritter:item:heavy-weapon', slot: 'paws' },
    { id: 'mausritter:item:torch', slot: 'paws' },
  ],
};
const warden: CharacterDraft = {
  systemId: 'lantern-guild',
  level: 1,
  values: { nerve: 1, wit: 1, voice: 1 },
  choices: {},
  entries: [{ id: 'lantern-guild:path:warden' }],
};
const runner: CharacterDraft = {
  systemId: 'shadowrun-6',
  values: { body: 4, agility: 5, reaction: 3, strength: 3, willpower: 3, firearms: 4, physicalDamage: 2 },
  choices: {},
  entries: [],
};

type RenderOptions = {
  locale?: Locale;
  host?: Partial<PluginHost>;
  peek?: CompendiumPeek | null;
  loadByIds?: RuleEntryLoader['byIds'];
  onTabsShown?: (tabs: string[]) => void;
};

function renderSheet(
  bundle: PluginBundle,
  character: CharacterDraft,
  { locale = Locale.English, host, peek = null, loadByIds, onTabsShown }: RenderOptions = {},
) {
  const entries = loadByIds
    ? createRuleEntries(bundle.pack, { byFilter: () => Promise.resolve([]), byIds: loadByIds })
    : null;
  return render(
    <Providers locale={locale}>
      <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle], host)}>
        <RuleEntriesContext value={entries}>
          <CompendiumPeekContext value={peek}>
            <CharacterSheet
              pack={bundle.pack}
              pluginId={pluginKey(bundle.manifest)}
              character={character}
              onTabsShown={onTabsShown}
            />
          </CompendiumPeekContext>
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
}

function withFields(bundle: PluginBundle, fields: unknown[]): PluginBundle {
  const section = { id: 'own', label: { en: 'Own' }, fields: fields as [SheetField, ...SheetField[]] };
  return { ...bundle, pack: { ...bundle.pack, sheet: { sections: [section] } } };
}

const mouseStats: Partial<PluginHost> = {
  deriveStats: () => Promise.resolve({ values: { str: 9 }, entries: [{ id: 'mausritter:item:torch' }] }),
};

describe('CharacterSheet', () => {
  it.each([
    [Locale.English, 'Some entries could not be loaded'],
    [Locale.German, 'Einige Einträge konnten nicht geladen werden'],
  ])('says in %s that entries are missing when they could not be loaded', async (locale, title) => {
    const { container } = renderSheet(testBundle('mausritter'), mouse, {
      locale,
      host: mouseStats,
      loadByIds: () => Promise.reject(new Error('offline')),
    });

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getAllByRole('region').length).toBeGreaterThan(0);
    await expectNoAxeViolations(container);
  });

  it('says nothing about loading when the entries are loaded', async () => {
    const loadByIds = vi.fn<RuleEntryLoader['byIds']>(() => Promise.resolve([]));
    renderSheet(testBundle('mausritter'), mouse, { host: mouseStats, loadByIds });

    expect((await screen.findAllByRole('region')).length).toBeGreaterThan(0);
    await vi.waitFor(() => expect(loadByIds).toHaveBeenCalled());
    await loadByIds.mock.results[0]!.value;
    expect(screen.queryByText('Some entries could not be loaded')).not.toBeInTheDocument();
  });

  it('shows the D&D sheet and switches its tabs with the keyboard', async () => {
    const user = userEvent.setup();
    // A reader sees the tab of the notes only with a text in it
    const noted = { ...fighter, play: { ...fighter.play, notes: 'Owes the smith' } };
    const { container } = renderSheet(testBundleWithPackEntries('dnd-2024'), noted);

    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent(/Armor Class\D*16/);
    expect(screen.getByRole('group', { name: 'Strength' })).toHaveTextContent('+3Score 16');
    expect(screen.getByRole('region', { name: 'Overview' })).toHaveTextContent(/Passive Perception\D*11/);
    expect(screen.getByRole('region', { name: 'Proficiencies' })).toHaveTextContent('Heavy Armor');
    expect(screen.queryByRole('group', { name: /^Failures/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show Death Saving Throws' }));
    expect(screen.getByRole('group', { name: /^Failures: 0 of 3/ })).toBeVisible();
    expect(screen.getByText(/System Reference Document 5\.2\.1/)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Actions' }));
    await user.keyboard('{ArrowRight}{Enter}');
    expect(screen.getByRole('tab', { name: 'Inventory' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('row', { name: /Chain Mail/ })).toHaveTextContent('Equipped');
    expect(screen.getByRole('region', { name: 'Coins' })).toHaveTextContent(/Platinum.*Gold.*Electrum.*Silver.*Copper/);

    await user.keyboard('{End}{Enter}');
    expect(screen.getByRole('tab', { name: 'Notes' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the saving throw and the skills of every ability in its block, with their proficiency', async () => {
    const trained: CharacterDraft = {
      ...fighter,
      entries: [
        ...fighter.entries,
        { id: 'dnd-2024:skill:stealth', as: 'proficiency' },
        { id: 'dnd-2024:skill:perception', as: 'expertise' },
      ],
    };
    renderSheet(testBundleWithPackEntries('dnd-2024'), trained);
    await screen.findByRole('group', { name: 'Strength' });

    const rows = (ability: string) =>
      within(screen.getByRole('group', { name: ability }))
        .getAllByRole('listitem')
        .map((row) => row.textContent);
    expect(rows('Strength')).toEqual(['proficientSaving throw+5', 'not proficientAthletics+3']);
    expect(rows('Dexterity')).toEqual([
      'not proficientSaving throw+2',
      'not proficientAcrobatics+2',
      'not proficientSleight of Hand+2',
      expect.stringMatching(/^proficientStealthDDisadvantage: .*Chain Mail.*\+4$/),
    ]);
    expect(rows('Constitution')).toEqual(['proficientSaving throw+4']);
    expect(rows('Intelligence')).toEqual([
      'not proficientSaving throw−1',
      'not proficientArcana−1',
      'not proficientHistory−1',
      'not proficientInvestigation−1',
      'not proficientNature−1',
      'not proficientReligion−1',
    ]);
    expect(rows('Wisdom')).toEqual([
      'not proficientSaving throw+1',
      'not proficientAnimal Handling+1',
      'not proficientInsight+1',
      'not proficientMedicine+1',
      'expertisePerception+5',
      'not proficientSurvival+1',
    ]);
    expect(rows('Charisma')).toEqual([
      'not proficientSaving throw+0',
      'not proficientDeception+0',
      'not proficientIntimidation+0',
      'not proficientPerformance+0',
      'not proficientPersuasion+0',
    ]);
    expect(screen.queryByRole('tab', { name: /Skills/ })).not.toBeInTheDocument();
  });

  it('leaves the mark out for a calculation that does not know the proficiency', async () => {
    const { container } = renderSheet(testBundleWithPackEntries('dnd-2024'), fighter, {
      host: {
        describeRolls: () =>
          Promise.resolve([{ id: 'save-str', type: 'save', label: 'Strength Save', modifier: 5, text: '1d20+5' }]),
      },
    });

    const strength = await screen.findByRole('group', { name: 'Strength' });
    expect(within(strength).getByRole('listitem')).toHaveTextContent(/^Saving throw\+5$/);
    expect(container.querySelector('[data-level]')).not.toBeInTheDocument();
  });

  it('shows attacks with their notes and spells with casting time, range and components', async () => {
    const user = userEvent.setup();
    const cleric: CharacterDraft = {
      ...fighter,
      entries: [
        { id: 'dnd-2024:class:cleric' },
        { id: 'dnd-2024:weapon:mace', as: 'equipped' },
        { id: 'dnd-2024:spell:sacred-flame', as: 'cantrip' },
        { id: 'dnd-2024:spell:bless', as: 'prepared' },
      ],
    };
    const { container } = renderSheet(testBundleWithPackEntries('dnd-2024'), cleric);

    const attacks = await screen.findByRole('table', { name: 'Action' });
    expect(
      within(attacks)
        .getAllByRole('columnheader')
        .map((head) => head.textContent),
    ).toEqual(['Name', 'Range', 'Hit', 'Damage', 'Properties']);
    expect(within(attacks).getByRole('row', { name: /^Mace/ })).toHaveTextContent(/5 ft\..*\+5.*1d6\+3 bludgeoning/);
    expect(within(attacks).getByRole('row', { name: /^Sacred Flame/ })).toHaveTextContent('DC 11 DEX');

    await user.click(screen.getByRole('tab', { name: 'Spells' }));
    const cantrips = screen.getByRole('table', { name: 'Cantrips' });
    expect(within(cantrips).getByRole('row', { name: /^Sacred Flame/ })).toHaveTextContent(
      /Action.*60 feet.*DC 11 DEX.*1d8 radiant.*V, S/,
    );
    expect(screen.getByRole('table', { name: 'Level 1' })).toHaveTextContent('Bless');
    await expectNoAxeViolations(container);
  });

  it('keeps one column for a fact in singular and plural and offers details only where there are any', async () => {
    const user = userEvent.setup();
    const caster: CharacterDraft = {
      ...fighter,
      entries: [
        { id: 'dnd-2024:class:cleric' },
        { id: 'dnd-2024:spell:guidance', as: 'cantrip' },
        { id: 'dnd-2024:spell:light', as: 'cantrip' },
      ],
    };
    renderSheet(testBundleWithPackEntries('dnd-2024'), caster);

    await user.click(await screen.findByRole('tab', { name: 'Spells' }));
    const cantrips = screen.getByRole('table', { name: 'Cantrips' });
    expect(
      within(cantrips)
        .getAllByRole('columnheader')
        .map((head) => head.textContent),
    ).toEqual(['Name', 'Time', 'Range', 'Effect', 'Notes']);
    expect(within(cantrips).getByRole('row', { name: /^Guidance/ })).toHaveTextContent('V, S');
    expect(within(cantrips).getByRole('row', { name: /^Light/ })).toHaveTextContent('V, M');
    expect(screen.getByRole('region', { name: 'Proficiencies' })).toHaveTextContent('Simple Weapons');
    expect(screen.queryByRole('button', { name: /Simple Weapons/ })).not.toBeInTheDocument();
  });

  it('shows the label of a chosen detail and leaves out weapons known only by their mastery', async () => {
    const user = userEvent.setup();
    const bundle = testBundleWithPackEntries('dnd-2024');
    const weapon = (id: string): Entry => ({ id: `dnd-2024:weapon:${id}`, type: 'weapon', name: { en: id } });
    const training: Entry = {
      id: 'dnd-2024:feat:drill',
      type: 'feat',
      name: { en: 'Drill' },
      grants: [{ type: 'entry', entry: 'dnd-2024:weapon:test-pike', as: 'mastery' }],
    };
    renderSheet(
      {
        ...bundle,
        pack: { ...bundle.pack, entries: [...bundle.pack.entries, training, weapon('test-pike'), weapon('test-club')] },
      },
      {
        ...fighter,
        entries: [...fighter.entries, { id: training.id }, { id: 'dnd-2024:weapon:test-club' }],
        data: { details: { alignment: 'lawful-good' } },
      },
    );

    await user.click(await screen.findByRole('tab', { name: 'Inventory' }));
    const weapons = screen.getByRole('table', { name: 'Equipment' });
    expect(weapons).toHaveTextContent('test-club');
    expect(weapons).not.toHaveTextContent('test-pike');
    await user.click(screen.getByRole('tab', { name: 'Background' }));
    expect(screen.getByText('Lawful Good')).toBeInTheDocument();
  });

  it('shows the labels in German', async () => {
    renderSheet(testBundleWithPackEntries('dnd-2024'), fighter, { locale: Locale.German });

    expect(await screen.findByRole('group', { name: 'Geschicklichkeit' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Übersicht' })).toBeInTheDocument();
  });

  it('shows measures in metric units', async () => {
    const bundle = withFields(testBundleWithPackEntries('dnd-2024'), [
      { id: 'speed', widget: 'stat', bind: 'values.speed.walk' },
      { id: 'speeds', widget: 'value-list', bind: 'values.speed', label: { en: 'Speeds', de: 'Tempo' } },
      { id: 'attacks', widget: 'attacks', bind: 'rolls' },
    ]);
    const character: CharacterDraft = {
      ...fighter,
      entries: [...fighter.entries, { id: 'dnd-2024:species:human' }, { id: 'dnd-2024:weapon:dagger', as: 'equipped' }],
    };
    renderSheet(bundle, character, { locale: Locale.German });

    expect(await screen.findAllByText('Bewegungsrate (m)')).toHaveLength(2);
    expect(screen.getAllByText('9')).toHaveLength(2);
    expect(screen.getByRole('table')).toHaveTextContent('1,5 Meter oder 6/18 Meter');
    expect(screen.queryByText(/Fuß/)).not.toBeInTheDocument();
  });

  it('shows the summaries of a feature and of its chosen options, and the rest on demand', async () => {
    const user = userEvent.setup();
    const bundle = withFields(testBundleWithPackEntries('cinder-watch'), [
      { id: 'features', widget: 'entries', bind: 'entries.feature', label: { en: 'Features' } },
    ]);
    const character: CharacterDraft = {
      systemId: 'cinder-watch',
      values: {},
      choices: {},
      entries: [{ id: 'cinder-watch:feature:practised-hands' }],
    };
    renderSheet(bundle, character);

    const summary = await screen.findByText('Your drilled tools hit harder and show their trick.');
    const card = within(summary.closest('li')!);
    expect(card.queryByText(/two tools better/)).not.toBeInTheDocument();

    card.getByRole('button', { name: 'Show more' }).focus();
    await user.keyboard('{Enter}');

    expect(card.getByText(/two tools better/)).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the measures of a section text in metric units', async () => {
    const bundle = testBundle('mausritter');
    const [first, ...others] = bundle.pack.sheet!.sections;
    const described = { ...first!, description: { en: 'Reach 30 feet', de: 'Reichweite 30 Fuß' } };
    renderSheet({ ...bundle, pack: { ...bundle.pack, sheet: { sections: [described, ...others] } } }, mouse, {
      locale: Locale.German,
    });

    expect(await screen.findByText('Reichweite 9 Meter')).toBeInTheDocument();
  });

  it('leaves out a section of the area preview and keeps the notes only that section names', async () => {
    const bundle = testBundle('lantern-guild');
    const beside: SheetSection = {
      id: 'beside',
      label: { en: 'Beside the steps' },
      area: 'preview',
      fields: [
        { id: 'journal', widget: 'notes', bind: 'notes' },
        { id: 'nerve', widget: 'stat', bind: 'values.nerve' },
      ],
    };
    const pack = { ...bundle.pack, sheet: { sections: [beside, ...bundle.pack.sheet!.sections.slice(0, 2)] } };
    renderSheet({ ...bundle, pack }, { ...warden, play: { notes: 'Owes Vex' } });

    expect(await screen.findByText('Owes Vex')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Earlier notes' })).toBeInTheDocument();
    expect(screen.queryByText('Beside the steps')).not.toBeInTheDocument();
  });

  it('keeps the measures a player wrote', async () => {
    const bundle = withFields(testBundleWithPackEntries('dnd-2024'), [
      { id: 'speed', widget: 'stat', bind: 'values.speed.walk' },
      { id: 'backstory', widget: 'text', bind: 'data.details.backstory', label: { en: 'Backstory' } },
    ]);
    const character: CharacterDraft = {
      ...fighter,
      entries: [...fighter.entries, { id: 'dnd-2024:species:human' }],
      data: { details: { backstory: 'I am 6 feet tall' } },
    };
    renderSheet(bundle, character, { locale: Locale.German });

    expect(await screen.findByText('Bewegungsrate (m)')).toBeInTheDocument();
    expect(screen.getByText('I am 6 feet tall')).toBeInTheDocument();
  });

  it('names the items in the slots with their details, the quantity beside the name', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    const stacked: CharacterDraft = {
      ...mouse,
      entries: [...mouse.entries, { id: 'mausritter:item:shield', slot: 'pack', quantity: 2 }],
    };
    renderSheet(testBundle('mausritter'), stacked, { peek: { campaignId: null, open } });

    const slots = await screen.findByRole('group', { name: 'Slots' });
    await user.click(within(slots).getByRole('button', { name: 'Heavy weapon' }));
    expect(open).toHaveBeenCalledWith('mausritter:item:heavy-weapon');
    expect(within(slots).getByRole('button', { name: 'Shield' }).closest('li')).toHaveTextContent('Shield ×2');
  });

  it('shows the slots of a mouse and marks overfull ones', async () => {
    const { container } = renderSheet(testBundle('mausritter'), mouse);

    const slots = await screen.findByRole('group', { name: 'Slots' });
    expect(within(slots).getByText('3 of 2')).toBeInTheDocument();
    expect(within(slots).getByText('Heavy weapon')).toBeInTheDocument();
    expect(screen.getByText('encumbered')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows monitors and rolls a pool', async () => {
    const user = userEvent.setup();
    const { container } = renderSheet(testBundle('shadowrun-6'), runner);

    expect(await screen.findByRole('group', { name: /Physical damage: 2 of \d+/ })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Combat' }));
    const pool = screen.getByRole('group', { name: 'Firearms' });
    expect(pool).toHaveTextContent('9 dice');
    await user.click(within(pool).getByRole('button', { name: /Roll/ }));
    expect(await within(pool).findByText(/^\d+ hits?$/)).toBeInTheDocument();
  });

  it('shows a dash for a missing value and skips an unknown widget', async () => {
    const bundle = withFields(testBundleWithPackEntries('dnd-2024'), [
      { id: 'missing', widget: 'number', bind: 'values.unknownKey' },
      { id: 'future', widget: 'hologram', bind: 'values.str', label: { en: 'Hologram' } },
    ]);
    renderSheet(bundle, fighter);

    const section = await screen.findByRole('region', { name: 'Own' });
    expect(section).toHaveTextContent('unknownKey');
    expect(section).toHaveTextContent('—');
    expect(section).not.toHaveTextContent('Hologram');
  });

  it('keeps the sheet when the plugin fails', async () => {
    const { container } = renderSheet(testBundleWithPackEntries('dnd-2024'), { ...fighter, entries: [] });

    expect(await screen.findByRole('alert')).toHaveTextContent('could not calculate this character');
    expect(screen.getByRole('region', { name: 'Abilities and Skills' })).toHaveTextContent('16');
    await expectNoAxeViolations(container);
  });
});

describe('CharacterSheet in one column', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const lantern: CharacterDraft = {
    systemId: 'lantern-guild',
    level: 1,
    values: { nerve: 1, wit: 1, voice: 1 },
    choices: {},
    entries: [{ id: 'lantern-guild:path:warden' }],
  };
  const tabNames = () => screen.queryAllByRole('tab').map((tab) => tab.textContent);
  const attributes = () => screen.queryAllByRole('region', { name: 'Attributes' });
  const selected = () => screen.getByRole('tab', { selected: true }).textContent;

  it('puts the attributes into a first tab and still opens the first tab of the plugin', async () => {
    stubElementWidth(390);
    const user = userEvent.setup();
    const shown = vi.fn();
    const { container } = renderSheet(testBundle('shadowrun-6'), runner, { onTabsShown: shown });

    await screen.findByRole('tab', { name: 'Attributes' });
    expect(tabNames()).toEqual(['Attributes', 'Status', 'Combat']);
    expect(selected()).toBe('Status');
    expect(attributes()).toHaveLength(0);
    expect(shown.mock.calls).toEqual([[['status', '_start', 'combat']]]);
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Attributes' }));
    expect(attributes()).toHaveLength(1);
    expect(screen.getByRole('tabpanel', { name: 'Attributes' })).toContainElement(attributes()[0]!);
    await expectNoAxeViolations(container);
  });

  it('keeps the two columns of a wide sheet without such a tab', async () => {
    stubElementWidth(800);
    const shown = vi.fn();
    renderSheet(testBundle('shadowrun-6'), runner, { onTabsShown: shown });

    await screen.findByRole('tab', { name: 'Status' });
    expect(tabNames()).toEqual(['Status', 'Combat']);
    expect(screen.getAllByRole('tabpanel', { hidden: true })).toHaveLength(2);
    expect(attributes()).toHaveLength(1);
    expect(shown.mock.calls).toEqual([[['status', 'combat']]]);
  });

  it('counts a sheet just below 800 px as narrow', async () => {
    stubElementWidth(799.5);
    renderSheet(testBundle('shadowrun-6'), runner);

    expect(await screen.findByRole('tab', { name: 'Attributes' })).toBeInTheDocument();
  });

  it.each([
    { scrollBar: 11, without: 806, beside: 795 },
    { scrollBar: 11.4, without: 811.2, beside: 799.8 },
  ])('settles when only the two columns need a scroll bar of $scrollBar px', async ({ scrollBar, without, beside }) => {
    const sheet = stubElementWidth(without, scrollBar);
    renderSheet(testBundle('shadowrun-6'), runner);
    await screen.findByRole('tab', { name: 'Status' });
    const hasStartTab = () => screen.queryByRole('tab', { name: 'Attributes' }) !== null;

    const answers = Array.from({ length: 6 }, () => {
      if (hasStartTab()) {
        sheet.resize(without);
      } else {
        sheet.resize(beside, true);
      }
      return hasStartTab();
    });

    expect(answers).toEqual([true, true, true, true, true, true]);
  });

  it.each([
    { change: 'they fit beside a scroll bar', width: 811, pageScrolls: false },
    { change: 'the sheet grows and the scroll bar stays', width: 800, pageScrolls: true },
  ])('returns to two columns when $change', async ({ width, pageScrolls }) => {
    const sheet = stubElementWidth(806);
    renderSheet(testBundle('shadowrun-6'), runner);
    await screen.findByRole('tab', { name: 'Status' });
    sheet.resize(795, true);
    expect(screen.getByRole('tab', { name: 'Attributes' })).toBeInTheDocument();

    sheet.resize(width, pageScrolls);
    expect(screen.queryByRole('tab', { name: 'Attributes' })).not.toBeInTheDocument();
  });

  it('never leaves an empty tab when the width changes with the attributes open', async () => {
    const sheet = stubElementWidth(390);
    const user = userEvent.setup();
    renderSheet(testBundle('shadowrun-6'), runner);
    await user.click(await screen.findByRole('tab', { name: 'Attributes' }));

    sheet.resize(1200);
    expect(tabNames()).toEqual(['Status', 'Combat']);
    expect(selected()).toBe('Status');
    expect(screen.getByRole('tabpanel', { name: 'Status' })).not.toBeEmptyDOMElement();
    expect(attributes()).toHaveLength(1);

    sheet.resize(390);
    expect(selected()).toBe('Attributes');
    expect(attributes()).toHaveLength(1);
  });

  it('does not mount the open tab again when the width changes', async () => {
    const sheet = stubElementWidth(390);
    const user = userEvent.setup();
    renderSheet(testBundle('shadowrun-6'), runner);
    await user.click(await screen.findByRole('tab', { name: 'Combat' }));
    const pool = screen.getByRole('group', { name: 'Firearms' });
    await user.click(within(pool).getByRole('button', { name: /Roll/ }));
    const result = await within(pool).findByText(/^\d+ hits?$/);

    sheet.resize(1200);
    expect(selected()).toBe('Combat');
    expect(screen.getByRole('group', { name: 'Firearms' })).toBe(pool);
    expect(result).toBeInTheDocument();

    sheet.resize(390);
    expect(selected()).toBe('Combat');
    expect(screen.getByRole('group', { name: 'Firearms' })).toBe(pool);
    expect(result).toBeInTheDocument();
  });

  it.each([
    { open: 'Combat', printed: 'Combat' },
    { open: 'Attributes', printed: 'Status' },
  ])('prints the attributes beside the tabs while $open is open', async ({ open, printed }) => {
    stubElementWidth(390);
    const user = userEvent.setup();
    const shown = vi.fn();
    renderSheet(testBundle('shadowrun-6'), runner, { onTabsShown: shown });
    await user.click(await screen.findByRole('tab', { name: open }));
    const panel = screen.getByRole('tabpanel', { name: open });

    act(() => {
      window.dispatchEvent(new Event('beforeprint'));
      expect(attributes()).toHaveLength(1);
    });
    expect(tabNames()).toEqual(['Status', 'Combat']);
    expect(selected()).toBe(printed);
    expect(screen.getByRole('tabpanel')).not.toContainElement(attributes()[0]!);
    expect(panel.isConnected).toBe(open === printed);

    fireEvent(window, new Event('afterprint'));
    expect(tabNames()).toEqual(['Attributes', 'Status', 'Combat']);
    expect(selected()).toBe(open);
    expect(attributes()).toHaveLength(open === 'Attributes' ? 1 : 0);
    expect(shown).toHaveBeenCalledTimes(1);
  });

  it('keeps the last answer while the sheet is hidden', async () => {
    const sheet = stubElementWidth(390);
    renderSheet(testBundle('shadowrun-6'), runner);
    await screen.findByRole('tab', { name: 'Attributes' });

    sheet.resize(0);
    expect(screen.getByRole('tab', { name: 'Attributes' })).toBeInTheDocument();
  });

  it('reaches the attributes with the keyboard', async () => {
    stubElementWidth(390);
    const user = userEvent.setup();
    renderSheet(testBundle('shadowrun-6'), runner);
    await user.click(await screen.findByRole('tab', { name: 'Status' }));

    await user.keyboard('{ArrowLeft}{Enter}');

    expect(selected()).toBe('Attributes');
  });

  it('names the tab in German', async () => {
    stubElementWidth(390);
    renderSheet(testBundle('shadowrun-6'), runner, { locale: Locale.German });

    expect(await screen.findByRole('tab', { name: 'Attribute' })).toBeInTheDocument();
  });

  it('holds start above side in the order of the plugin', async () => {
    stubElementWidth(390);
    const user = userEvent.setup();
    renderSheet(testBundleWithPackEntries('dnd-2024'), fighter);

    await user.click(await screen.findByRole('tab', { name: 'Attributes' }));

    const panel = screen.getByRole('tabpanel', { name: 'Attributes' });
    const [first, second] = within(panel).getAllByRole('region');
    expect(first).toHaveAccessibleName('Abilities and Skills');
    expect(second).toHaveAccessibleName('Proficiencies');
    expect(screen.getAllByRole('region', { name: 'Abilities and Skills' })).toHaveLength(1);
  });

  it('leaves a sheet without tabs as it is', async () => {
    const sheet = stubElementWidth(1200);
    renderSheet(testBundle('lantern-guild'), lantern);
    await screen.findByRole('region', { name: 'Training' });
    const regions = screen.getAllByRole('region');

    sheet.resize(390);

    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getAllByRole('region')).toEqual(regions);
  });
});
