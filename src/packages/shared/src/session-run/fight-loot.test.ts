import { describe, expect, it } from 'vitest';

import {
  defeatedFirst,
  type FightLootInput,
  linesWith,
  type LootFighter,
  lootKeyOf,
  type LootLine,
  lootLines,
  type LootMark,
  markOf,
  originText,
  rollTotals,
  withMarks,
} from './fight-loot';

const fighter = (id: string, overrides: Partial<LootFighter> = {}): LootFighter => ({
  id,
  combatantId: 'goblins',
  characterId: null,
  npcId: null,
  name: 'Goblin',
  number: Number(id.at(-1)),
  side: 'ENEMY',
  maximumHitPoints: 7,
  damage: 0,
  isOut: false,
  ...overrides,
});
const mark = (fighterId: string, text: string, overrides: Partial<LootMark> = {}): LootMark => ({
  fighterId,
  entryId: null,
  text,
  number: 1,
  rolls: [],
  isHandedOut: true,
  characterId: null,
  ...overrides,
});
const textLoot = (text: string, carriers: number | null = null) => ({ entryId: null, text, count: 1, carriers });
const goblins = [fighter('g1'), fighter('g2'), fighter('g3')];
const linesOf = (overrides: Partial<FightLootInput>) =>
  lootLines({ combatants: [], npcLoot: new Map(), fighters: goblins, removed: [], marks: [], ...overrides });
const shown = (lines: readonly LootLine[]) =>
  lines.map(({ entryId, text, units }) => `${text ?? entryId}: ${units.map(({ fighterId }) => fighterId).join(' ')}`);
const row = (...loot: ReturnType<typeof textLoot>[]) => [{ id: 'goblins', loot }];

describe('lootLines', () => {
  it('lists the same entry with another amount on its own line and marks per entry', () => {
    const rope = (count: number) => ({ entryId: 'rope', text: null, count, carriers: 1 });
    const marks = [mark('g1', '', { entryId: 'rope', text: null, number: 2 })];

    const lines = linesOf({ combatants: [{ id: 'goblins', loot: [rope(3), rope(1)] }], marks });

    expect(
      lines.map(({ count, units }) => [count, units.map(({ number, isHandedOut }) => [number, isHandedOut])]),
    ).toEqual([
      [3, [[1, false]]],
      [1, [[2, true]]],
    ]);
  });

  it('counts what was handed out of an item that has left the encounter once', () => {
    const marks = [mark('g1', '', { entryId: 'rope', text: null })];

    expect(linesOf({ marks }).map(({ count }) => count)).toEqual([1]);
  });

  it('gives an item to each of a row or to the first ones only', () => {
    const combatants = row(textLoot('Knife'), textLoot('Map', 1), textLoot('Ring', 9));

    expect(shown(linesOf({ combatants }))).toEqual(['Knife: g1 g2 g3', 'Map: g1', 'Ring: g1 g2 g3']);
  });

  it('counts who already gave the item first', () => {
    const combatants = row(textLoot('Map', 2));

    expect(shown(linesOf({ combatants, marks: [mark('g3', 'Map')] }))).toEqual(['Map: g1 g3']);
  });

  it('keeps the loot of a removed opponent that was defeated', () => {
    const fallen = { ...goblins[0]!, damage: 7 };
    const lines = linesOf({ combatants: row(textLoot('Knife')), fighters: goblins.slice(1), removed: [fallen] });

    expect(shown(lines)).toEqual(['Knife: g1 g2 g3']);
    expect(lines[0]!.units[0]).toMatchObject({ isHandedOut: false, isDefeated: true });
  });

  it('keeps what was handed out when the encounter has changed since', () => {
    const marks = [
      mark('g1', 'Knife', { characterId: 'nils' }),
      mark('g2', 'Knife', { isHandedOut: false, rolls: [3] }),
    ];

    expect(shown(linesOf({ combatants: row(textLoot('Map', 1)), marks }))).toEqual(['Map: g1', 'Knife: g1']);
    expect(shown(linesOf({ marks }))).toEqual(['Knife: g1']);
  });

  it('keeps what a removed opponent gave, and nothing else of it while it was standing', () => {
    const combatants = row(textLoot('Knife'), textLoot('Map', 1));
    const input = { combatants, fighters: goblins.slice(1), removed: [goblins[0]!, goblins[1]!] };

    expect(shown(linesOf(input))).toEqual(['Knife: g2 g3', 'Map: g2']);
    const lines = linesOf({ ...input, marks: [mark('g1', 'Map')] });
    expect(shown(lines)).toEqual(['Knife: g2 g3', 'Map: g1']);
    expect(lines[1]!.units[0]).toMatchObject({ isHandedOut: true, isDefeated: true });
  });

  it('tells equal items of one opponent apart', () => {
    const [line] = linesOf({
      combatants: row(textLoot('Knife'), textLoot(' Knife ')),
      fighters: goblins.slice(0, 1),
      marks: [mark('g1', 'Knife', { number: 2 })],
    });

    expect(line!.units.map(({ number, isHandedOut }) => [number, isHandedOut])).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it('sums up equal items of several rows in the order of the encounter', () => {
    const lines = linesOf({
      combatants: [
        { id: 'goblins', loot: [textLoot('Knife', 2)] },
        { id: 'orcs', loot: [textLoot('Axe'), textLoot('Knife')] },
      ],
      fighters: [fighter('o1', { combatantId: 'orcs', name: 'Orc' }), ...goblins],
    });

    expect(shown(lines)).toEqual(['Knife: g1 g2 o1', 'Axe: o1']);
    expect(originText(lines[0]!.units)).toBe('Goblin 1, 2 \u00b7 Orc');
  });

  it('adds the loot of the article of an NPC that is an enemy, also when it joined later', () => {
    const vex = { npcId: 'vex', name: 'Vex' };
    const npcLoot = new Map([['vex', [textLoot('Letter')]]]);
    const combatants = [{ id: 'captain', loot: [textLoot('Letter')] }];
    const of = (overrides: Partial<LootFighter>) =>
      linesOf({ combatants, npcLoot, fighters: [fighter('v1', { ...vex, ...overrides })] })[0]?.units.map(
        ({ number }) => number,
      );

    expect(of({ combatantId: 'captain' })).toEqual([1, 2]);
    expect(of({ combatantId: 'captain', side: 'ALLY' })).toEqual([1]);
    expect(of({ combatantId: 'late' })).toEqual([1]);
    expect(of({ combatantId: 'late', side: 'ALLY' })).toBeUndefined();
  });

  it('counts an NPC that has a character sheet', () => {
    const vex = fighter('vex', { characterId: 'sheet-of-vex', npcId: 'vex', number: 1 });

    expect(shown(linesOf({ combatants: row(textLoot('Knife')), fighters: [vex] }))).toEqual(['Knife: vex']);
  });

  it('never counts a character of the party', () => {
    const nils = fighter('nils', { characterId: 'nils', number: 1 });

    expect(linesOf({ combatants: row(textLoot('Knife')), fighters: [nils] })).toEqual([]);
  });
});

describe('the groups of the loot', () => {
  const fighters = [goblins[0]!, fighter('g2', { damage: 7 }), fighter('g3', { isOut: true })];
  const lines = linesOf({ combatants: row(textLoot('Knife')), fighters });

  it('splits a line by who is defeated', () => {
    expect(shown(linesWith(lines, ({ isDefeated }) => isDefeated))).toEqual(['Knife: g2 g3']);
    expect(shown(linesWith(lines, ({ isDefeated }) => !isDefeated))).toEqual(['Knife: g1']);
    expect(linesWith(lines, () => false)).toEqual([]);
  });

  it('lists the defeated ones first', () => {
    expect(shown(defeatedFirst(lines))).toEqual(['Knife: g2 g3 g1']);
  });
});

describe('marks', () => {
  it('replaces the mark of the same item and keeps the others', () => {
    const open = mark('g1', 'Knife', { isHandedOut: false });
    const other = mark('g2', 'Knife');

    expect(withMarks([open, other], [mark('g1', 'Knife')])).toEqual([mark('g1', 'Knife'), other]);
  });

  it('writes only what the server knows', () => {
    const [unit] = linesOf({ combatants: row(textLoot('Knife')) })[0]!.units;

    expect(markOf(unit!, { isHandedOut: true })).toEqual(mark('g1', 'Knife'));
    expect(lootKeyOf(unit!)).toBe(lootKeyOf(mark('g1', 'Knife')));
  });

  it('adds up the rolls of each expression on its own', () => {
    expect(rollTotals([mark('g1', 'x', { rolls: [3, 1] }), mark('g2', 'x', { rolls: [5, 2] })])).toEqual([8, 3]);
    expect(rollTotals([])).toEqual([]);
  });
});
