import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { repositoryRoot } from '../../src/packages/plugin-api/src/testing/repository.ts';
import { toDndStatblock } from './dnd-statblock.ts';

type Option = { id: string; label: { de: string; en: string } };
type Pack = { statblock: { fields: { id: string; options?: Option[] }[] } };

const pack = JSON.parse(readFileSync(join(repositoryRoot, 'src/systems/dnd-2024/dist/pack.json'), 'utf8')) as Pack;
const optionsOf = (id: string) => pack.statblock.fields.find((field) => field.id === id)!.options!;

describe('toDndStatblock', () => {
  it('maps every field of the prototype', () => {
    expect(
      toDndStatblock({
        size: 'Groß',
        type: 'Drache',
        alignment: 'Chaotisch böse',
        ac: 17,
        hp: 75,
        hpFormula: '10 W 10 + 20',
        speed: '12 m',
        abilities: { str: 19, dex: 10 },
        saves: ['wis', 'dex'],
        cr: 4,
        skills: 'Heimlichkeit + 6, Wahrnehmung +4; Überzeugen −1',
        senses: 'Dunkelsicht 18 m',
        languages: '',
        traits: 'A\r\nB',
        actions: 'C',
        bonus: 'D',
        reactions: 'E',
        legendary: 'F',
      }),
    ).toEqual({
      warnings: [],
      data: {
        size: 'large',
        type: 'Drache',
        alignment: 'Chaotisch böse',
        ac: 17,
        hp: 75,
        hpDice: '10d10 + 20',
        speed: '12 m',
        abilities: { str: { score: 19 }, dex: { score: 10 } },
        saves: ['dex', 'wis'],
        cr: '4',
        skills: [
          { id: 'stealth', bonus: 6 },
          { id: 'perception', bonus: 4 },
          { id: 'persuasion', bonus: -1 },
        ],
        senses: 'Dunkelsicht 18 m',
        traits: 'A\nB',
        actions: 'C',
        bonusActions: 'D',
        reactions: 'E',
        legendaryActions: 'F',
      },
    });
  });

  it('reports what it does not know instead of dropping it silently', () => {
    const { data, warnings } = toDndStatblock({
      size: 'Kolossal',
      cr: '31',
      ac: 'hoch',
      abilities: { luck: 3 },
      saves: ['luck'],
      skills: 'Kochen +2',
      from: 'mon:goblin',
      crit: '',
    });

    expect(data).toEqual({});
    expect(warnings).toEqual([
      'The size "Kolossal" is not known.',
      'The challenge rating "31" is not known.',
      'The value of ac "hoch" is not known.',
      'The ability luck "3" is not known.',
      'The save "luck" is not known.',
      'The skill "Kochen +2" is not known.',
      'The reference to "mon:goblin" was left out, its values are already copied.',
    ]);
  });

  it.each(optionsOf('size'))('knows the German size $label.de', ({ id, label }) => {
    expect(toDndStatblock({ size: label.de })).toEqual({ data: { size: id, cr: '0' }, warnings: [] });
  });

  it.each([
    ['Großes', 'large'],
    ['Mittelgroßer', 'medium'],
    ['Riesige', 'huge'],
    ['Kleinen', 'small'],
    ['Medium', 'medium'],
    ['Gargantuan', 'gargantuan'],
  ])('knows the declined or English size %s', (size, id) => {
    expect(toDndStatblock({ size, type: 'X' })).toEqual({ data: { size: id, type: 'X', cr: '0' }, warnings: [] });
  });

  it.each([
    ['Kleiner', 'oder mittelgroßer Humanoide (Goblinoide)', 'Humanoide (Goblinoide)'],
    ['Mittelgroßer', 'oder kleiner Humanoide', 'Humanoide'],
    ['Small', 'or Medium Humanoid', 'Humanoid'],
    ['Medium', 'or Small Humanoid', 'Humanoid'],
  ])('joins the size %s with the type "%s"', (size, source, type) => {
    expect(toDndStatblock({ size, type: source })).toEqual({
      data: { size: 'small-or-medium', type, cr: '0' },
      warnings: [],
    });
  });

  it('reads a missing challenge rating as 0', () => {
    expect(toDndStatblock({ ac: 12 })).toEqual({ data: { ac: 12, cr: '0' }, warnings: [] });
  });

  it.each(optionsOf('skills'))('knows the German skill $label.de', ({ id, label }) => {
    expect(toDndStatblock({ skills: `${label.de} +2` }).data).toEqual({ skills: [{ id, bonus: 2 }], cr: '0' });
  });

  it.each(optionsOf('skills'))('knows the English skill $label.en', ({ id, label }) => {
    expect(toDndStatblock({ skills: `${label.en} +2` }).data).toEqual({ skills: [{ id, bonus: 2 }], cr: '0' });
  });

  it.each(optionsOf('cr'))('knows the challenge rating $id', ({ id }) => {
    expect(toDndStatblock({ cr: id }).data).toEqual({ cr: id });
  });
});
