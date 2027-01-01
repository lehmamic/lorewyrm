import { describe, expect, it } from 'vitest';

import type { CharacterDraft, DerivedStats, PluginBundle } from '@lorewyrm/plugin-api';

import { factsBeforeHeading, splitDescription } from '../compendium/split-description';
import { Locale } from '../i18n/locale';
import type { Localize } from '../rule-engine/use-localize';
import { createTestPluginHost, testBundle, testEntries } from '../test/test-plugin-host';
import { characterCoreValues, type CoreValue, statblockCoreValues } from './core-values';

const dnd = testBundle('dnd-2024');
const tidewardens = testBundle('tidewardens');
const mausritter = testBundle('mausritter');
const localizeTo =
  (locale: Locale): Localize =>
  (text) =>
    text[locale] ?? text.en!;
const pairs = (values: readonly CoreValue[]) => values.map(({ label, value }) => [label, value]);

function draftOf({ manifest }: PluginBundle, play: CharacterDraft['play'] = {}): CharacterDraft {
  return { systemId: manifest.id, level: 3, values: {}, choices: {}, entries: [], play };
}

const guard = {
  [Locale.English]: [
    '*Medium Humanoid, Neutral*',
    '**AC** 17  \n**Initiative** +7 (17)  \n**HP** 150 (20d10 + 40)  \n**Speed** 30 ft., Climb 20 ft.',
    '**Skills** Perception +5  \n**Senses** Darkvision 120 ft.; Passive Perception 15  \n**CR** 9 (XP 5,000; PB +4)',
    'It waits.',
  ].join('\n\n'),
  [Locale.German]: [
    '*Mittelgroßer Humanoide, neutral*',
    '**RK** 17  \n**Initiative** +7 (17)  \n**TP** 150 (20W10 + 40)  \n**Bewegungsrate** 9 m, Klettern 6 m',
    '**Fertigkeiten** Wahrnehmung +5  \n**Sinne** Dunkelsicht 36 m; Passive Wahrnehmung 15  \n**HG** 9',
    'Es wartet.',
  ].join('\n\n'),
};

describe('The core values of a character', () => {
  const stats: DerivedStats = {
    values: { armorClass: 16, initiative: 2, proficiencyBonus: 2, 'speed.walk': 30, 'passive.perception': 13 },
    resources: { hitPoints: { max: 28 }, hitDice: { max: 3 } },
  };

  it('are the hit points with what is left and the numbers of the header that the plugin previews', () => {
    const character = draftOf(dnd, { used: { hitPoints: 9 }, values: { 'hitPoints.temp': 4, armorClass: 18 } });
    const { hitPoints, values } = characterCoreValues(dnd.pack, { character, stats }, localizeTo(Locale.English));

    expect(hitPoints).toEqual([{ key: 'hitPoints', label: 'Hit Points', max: 28, used: 9, temporary: 4 }]);
    expect(pairs(values)).toEqual([
      ['Armor Class', '18'],
      ['Initiative', '2'],
      ['Proficiency Bonus', '+2'],
      ['Speed (ft.)', '30'],
      ['Passive Perception', '13'],
    ]);
  });

  it('follow what another plugin previews, or its whole header when it previews nothing', () => {
    const source = (bundle: PluginBundle, own: DerivedStats) => ({ character: draftOf(bundle), stats: own });
    const tide = characterCoreValues(
      tidewardens.pack,
      source(tidewardens, { values: { grit: 3 }, resources: { vigor: { max: 9 } } }),
      localizeTo(Locale.German),
    );
    const mouse = characterCoreValues(
      mausritter.pack,
      source(mausritter, { values: { str: 9, dex: 11 }, resources: { hitProtection: { max: 4 } } }),
      localizeTo(Locale.English),
    );

    expect(tide.hitPoints).toMatchObject([{ key: 'vigor', max: 9 }]);
    expect(tide.values).toEqual([]);
    expect(mouse.hitPoints).toMatchObject([{ key: 'hitProtection', max: 4 }]);
    expect(mouse.values.map(({ key, value }) => [key, value])).toEqual([
      ['str', '9'],
      ['dex', '11'],
    ]);
  });

  it('have a sign where the plugin asks for one', () => {
    const { pack } = tidewardens;
    const withoutPreview = { ...pack, workflows: [] };
    const signs = characterCoreValues(
      withoutPreview,
      { character: draftOf(tidewardens), stats: { values: { grit: 3, tide: 2 } } },
      localizeTo(Locale.English),
    );
    const ofStatblock = statblockCoreValues(
      withoutPreview,
      { facts: [], values: { grit: 3, tide: 0 } },
      localizeTo(Locale.English),
    );

    expect(pairs(signs.values)).toEqual(
      expect.arrayContaining([
        ['Grit', '3'],
        ['Tide sense', '+2'],
      ]),
    );
    expect(pairs(ofStatblock)).toEqual([
      ['Grit', '3'],
      ['Tide sense', '+0'],
    ]);
  });

  it('are empty without a header', () => {
    const { pack } = testBundle('reed-ferry');
    const source = { character: draftOf(testBundle('reed-ferry')), stats: { values: { reach: 2 } } };

    expect(characterCoreValues(pack, source, localizeTo(Locale.English))).toEqual({ hitPoints: [], values: [] });
  });
});

describe('The core values of a stat block', () => {
  it.each([
    [Locale.English, ['Hit Points', 'Armor Class', 'Initiative', 'Passive Perception']],
    [Locale.German, ['Trefferpunkte', 'Rüstungsklasse', 'Initiative', 'Passive Wahrnehmung']],
  ])('are found in the facts of an entry in %s', (locale, labels) => {
    const { facts } = splitDescription(guard[locale], { dropTables: true });

    expect(pairs(statblockCoreValues(dnd.pack, { facts }, localizeTo(locale)))).toEqual(
      labels.map((label, index) => [label, ['150', '17', '+7', '15'][index]]),
    );
  });

  it.each([Locale.English, Locale.German])('are complete for every monster of the plugin in %s', (locale) => {
    const monsters = testEntries('dnd-2024').filter(({ type }) => type === 'monster');
    const read = monsters.map(({ id, description }) => {
      const { facts, body } = splitDescription(description![locale]!, { dropTables: true });
      const all = [...facts, ...factsBeforeHeading(body)];
      return {
        id,
        isSummoned: description![Locale.English]!.includes('**CR** None'),
        values: statblockCoreValues(dnd.pack, { facts: all }, localizeTo(locale)),
      };
    });
    const incomplete = read.filter(
      ({ values }) => values.length !== 4 || values.some(({ value }) => !/^[+−–-]?\d+$/.test(value)),
    );
    // The values of a summoned creature depend on who summons it, so they can be a text.
    const summoned = read.filter(({ isSummoned }) => isSummoned);

    expect(monsters.length).toBeGreaterThan(300);
    expect(incomplete.filter(({ isSummoned }) => !isSummoned).map(({ id }) => id)).toEqual([]);
    expect(summoned.length).toBeGreaterThan(0);
    for (const { values } of summoned) {
      expect(values.map(({ key }) => key)).toEqual(expect.arrayContaining(['hitPoints', 'armorClass']));
    }
  });

  it('are labelled in the language of the app when the entry has another one', () => {
    const { facts } = splitDescription(guard[Locale.English], { dropTables: true });

    expect(pairs(statblockCoreValues(dnd.pack, { facts }, localizeTo(Locale.German)))[0]).toEqual([
      'Trefferpunkte',
      '150',
    ]);
  });

  it.each([Locale.English, Locale.German])('come from the plugin for an own stat block in %s', async (locale) => {
    const senses = locale === Locale.German ? 'Passive Wahrnehmung 12' : 'Passive Perception 12';
    const data = { ac: 15, hp: 31, senses };
    const view = await createTestPluginHost([dnd]).describeStatblock('dnd-2024', { data }, { locale });

    const values = statblockCoreValues(dnd.pack, view, localizeTo(locale));

    expect(Object.fromEntries(values.map(({ key, value }) => [key, value]))).toEqual({
      hitPoints: '31',
      armorClass: '15',
      initiative: '0',
      proficiencyBonus: '+2',
      'passive.perception': '12',
    });
  });

  it('keep a text that is no single number and leave out what the stat block does not say', () => {
    const facts = [
      { label: 'Hit Protection', value: '3 per mouse' },
      { label: 'Notes', value: 'STRONG 12 men' },
    ];

    expect(statblockCoreValues(mausritter.pack, { facts }, localizeTo(Locale.English))).toEqual([
      expect.objectContaining({ value: '3 per mouse' }),
    ]);
  });
});
