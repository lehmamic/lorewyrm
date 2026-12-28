import { describe, expect, it } from 'vitest';

import { parseMonsterData } from './parse-monster-data';
import { parseSpellData } from './parse-spell-data';
import { factsBeforeHeading, splitDescription } from './split-description';

describe('parseMonsterData', () => {
  it('reads the numbers and abilities', () => {
    expect(
      parseMonsterData(
        JSON.stringify({
          ac: 16,
          hp: 66,
          hpDice: '12d8+12',
          cr: 0.25,
          abilities: { str: { score: 10, mod: 0, save: 2 } },
        }),
      ),
    ).toEqual({
      armorClass: 16,
      hitPoints: 66,
      hitDice: '12d8+12',
      initiative: null,
      challengeRating: '1/4',
      experience: null,
      abilities: [{ key: 'str', score: 10, modifier: 0, save: 2 }],
    });
  });

  it('accepts plain scores and skips broken abilities', () => {
    const data = parseMonsterData(JSON.stringify({ abilities: { str: 8, dex: 'high', con: null } }));

    expect(data?.abilities).toEqual([{ key: 'str', score: 8, modifier: null, save: null }]);
  });

  it.each([null, undefined, '', '{', '[]', '"text"', '{}', '{"ac":"16","abilities":[1]}'])(
    'finds no statblock in %s',
    (json) => {
      expect(parseMonsterData(json)).toBeNull();
    },
  );
});

describe('parseSpellData', () => {
  it('reads casting details', () => {
    expect(
      parseSpellData(
        JSON.stringify({
          level: 2,
          school: 'abjuration',
          castingTime: 'Action',
          components: { verbal: true, somatic: false, material: true, materialText: 'a strip of cloth' },
          ritual: true,
        }),
      ),
    ).toEqual({
      level: 2,
      castingTime: 'Action',
      range: null,
      duration: null,
      components: 'V, M (a strip of cloth)',
      hasMaterial: true,
      isConcentration: false,
      isRitual: true,
    });
  });

  it.each([null, '{', '[]', '{}', '{"level":"two"}'])('finds no spell in %s', (json) => {
    expect(parseSpellData(json)).toBeNull();
  });
});

describe('splitDescription', () => {
  it('takes the subtitle and the facts out of the head', () => {
    const text =
      '*Cantrip (Wizard)*\n\n**Range:** 60 feet\n\n**Duration:** Instant\n\nYou hurl fire.\n\n***More.*** Extra.';

    expect(splitDescription(text, { dropTables: false })).toEqual({
      subtitle: 'Cantrip (Wizard)',
      facts: [
        { label: 'Range', value: '60 feet' },
        { label: 'Duration', value: 'Instant' },
      ],
      body: 'You hurl fire.\n\n***More.*** Extra.',
    });
  });

  it('reads several facts from one line and drops the ability table', () => {
    const text =
      'Small Beast\n\n**AC** 11 **Initiative** +1\n\n| A |\n|---|\n| 1 |\n\n**Senses** Darkvision\n\n### Actions';

    expect(splitDescription(text, { dropTables: true })).toEqual({
      subtitle: 'Small Beast',
      facts: [
        { label: 'AC', value: '11' },
        { label: 'Initiative', value: '+1' },
        { label: 'Senses', value: 'Darkvision' },
      ],
      body: '### Actions',
    });
  });

  it('keeps the table when it carries the only abilities', () => {
    const text = '**AC** 11\n\n| A |\n|---|\n| 1 |';

    expect(splitDescription(text, { dropTables: false }).body).toBe('| A |\n|---|\n| 1 |');
  });

  it.each([
    '**Multiattack.** The toad makes *two* bite attacks.',
    '**Range** 60 ft (*see text*)',
    '**Range** 60 ft\n**Targets** *one* creature',
  ])('keeps a block with emphasis in its text in the body: %s', (block) => {
    expect(splitDescription(`**AC** 11\n\n${block}`, { dropTables: false })).toEqual({
      subtitle: null,
      facts: [{ label: 'AC', value: '11' }],
      body: block,
    });
    expect(splitDescription(block, { dropTables: false })).toEqual({ subtitle: null, facts: [], body: block });
  });

  it.each(['', 'Just a text.', 'First line.\n\nSecond line.', '***Trait.*** A text.'])('leaves "%s" alone', (text) => {
    expect(splitDescription(text, { dropTables: true })).toEqual({ subtitle: null, facts: [], body: text });
  });
});

describe('factsBeforeHeading', () => {
  it('reads facts with emphasis in them, but none after a heading', () => {
    const text =
      '**Immunities** Psychic (with *Blank Mind*)\n\n**Senses** Darkvision\n\nIt waits.\n\n### Actions\n\n**Bite** Hard';

    expect(factsBeforeHeading(text)).toEqual([
      { label: 'Immunities', value: 'Psychic (with Blank Mind)' },
      { label: 'Senses', value: 'Darkvision' },
    ]);
  });
});
