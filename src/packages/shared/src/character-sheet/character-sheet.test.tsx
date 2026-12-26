import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import { type CharacterDraft, type Entry, type PluginBundle, pluginKey, type SheetField } from '@lorewyrm/plugin-api';

import { type CompendiumPeek, CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { Locale } from '../i18n/locale';
import type { PluginHost } from '../rule-engine/plugin-host';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { createRuleEntries, type RuleEntryLoader } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { Providers } from '../test/render-app';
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
};

function renderSheet(
  bundle: PluginBundle,
  character: CharacterDraft,
  { locale = Locale.English, host, peek = null, loadByIds }: RenderOptions = {},
) {
  const entries = loadByIds
    ? createRuleEntries(bundle.pack, { byFilter: () => Promise.resolve([]), byIds: loadByIds })
    : null;
  return render(
    <Providers locale={locale}>
      <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle], host)}>
        <RuleEntriesContext value={entries}>
          <CompendiumPeekContext value={peek}>
            <CharacterSheet pack={bundle.pack} pluginId={pluginKey(bundle.manifest)} character={character} />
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
    const { container } = renderSheet(testBundleWithPackEntries('dnd-2024'), fighter);

    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent(/Armor Class\D*16/);
    expect(screen.getByRole('group', { name: 'Strength' })).toHaveTextContent('+3Score 16');
    expect(screen.getByRole('region', { name: 'Overview' })).toHaveTextContent(/Passive Perception\D*11/);
    expect(screen.getByRole('region', { name: 'Passive Values' })).toHaveTextContent('Insight');
    expect(screen.getByRole('group', { name: /^Failures: 0 of 3/ })).toBeInTheDocument();
    expect(screen.getByText('Death Saving Throws')).toBeVisible();
    expect(screen.getByText(/System Reference Document 5\.2\.1/)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Actions' }));
    await user.keyboard('{ArrowRight}{Enter}');
    expect(screen.getByRole('tab', { name: 'Inventory' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('list', { name: 'Items' })).toHaveTextContent('Chain Mail · Equipped');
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

    const attacks = await screen.findByRole('table', { name: 'Attacks' });
    expect(
      within(attacks)
        .getAllByRole('columnheader')
        .map((head) => head.textContent),
    ).toEqual(['Name', 'Attack', 'Damage', 'Notes']);
    expect(within(attacks).getByRole('row', { name: /^Sacred Flame/ })).toHaveTextContent('DC 11 DEX');

    await user.click(screen.getByRole('tab', { name: 'Spells' }));
    const cantrips = screen.getByRole('table', { name: 'Cantrips' });
    expect(within(cantrips).getByRole('row', { name: /^Sacred Flame/ })).toHaveTextContent(/Action.*60 feet.*V, S/);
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
    ).toEqual(['Name', 'Casting Time', 'Range', 'Components']);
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
    const weapons = screen.getByRole('list', { name: 'Items' });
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
    expect(screen.getByRole('table')).toHaveTextContent('Wurfwaffe (6/18 Meter)');
    expect(screen.queryByText(/Fuß/)).not.toBeInTheDocument();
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

    expect(await screen.findByRole('img', { name: /Physical damage: 2 of \d+/ })).toBeInTheDocument();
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
