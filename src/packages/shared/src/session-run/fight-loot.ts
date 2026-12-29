import type { SavedLoot } from '../loot/loot-item';
import { type Fighter, FighterSide, isDown } from './fight-order';

export type LootKey = {
  readonly fighterId: string;
  readonly entryId: string | null;
  readonly text: string | null;
  // Which of the equal items of this fighter, counted from 1
  readonly number: number;
};

export type LootMark = LootKey & {
  readonly rolls: readonly number[];
  readonly isHandedOut: boolean;
  readonly characterId: string | null;
};

type LootOrigin = { readonly name: string; readonly number: number | null };

export type LootUnit = LootMark & { readonly origin: LootOrigin; readonly isDefeated: boolean };

export type LootLine = {
  readonly key: string;
  readonly entryId: string | null;
  readonly text: string | null;
  // How many of the entry each unit is
  readonly count: number;
  readonly units: readonly LootUnit[];
};

export type LootFighter = Pick<
  Fighter,
  'id' | 'combatantId' | 'characterId' | 'npcId' | 'name' | 'number' | 'side' | 'maximumHitPoints' | 'damage' | 'isOut'
>;

export type LootSource = { readonly id: string; readonly loot: readonly SavedLoot[] };

export type FightLootInput = {
  combatants: readonly LootSource[];
  npcLoot: ReadonlyMap<string, readonly SavedLoot[]>;
  fighters: readonly LootFighter[];
  removed: readonly LootFighter[];
  marks: readonly LootMark[];
};

type NumberedItem = Pick<LootKey, 'entryId' | 'text' | 'number'> & {
  key: string;
  count: number;
  carriers: number | null;
};
type Member = { fighter: LootFighter; isRemoved: boolean };

export const lootKeyOf = ({ fighterId, entryId, text, number }: LootKey) =>
  JSON.stringify([fighterId, entryId, text, number]);

export function groupedBy<Item, Key>(items: readonly Item[], keyOf: (item: Item) => Key): Map<Key, Item[]> {
  const groups = new Map<Key, Item[]>();
  items.forEach((item) => groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]));
  return groups;
}

export function withMarks(saved: readonly LootMark[], marks: readonly LootMark[]): readonly LootMark[] {
  return marks.length === 0
    ? saved
    : [...new Map([...saved, ...marks].map((mark) => [lootKeyOf(mark), mark])).values()];
}

export function markOf(
  { fighterId, entryId, text, number, rolls, isHandedOut, characterId }: LootMark,
  change: Partial<Pick<LootMark, 'rolls' | 'isHandedOut' | 'characterId'>> = {},
): LootMark {
  return { fighterId, entryId, text, number, rolls, isHandedOut, characterId, ...change };
}

const itemKeyOf = ({ entryId, text }: Pick<LootKey, 'entryId' | 'text'>) =>
  entryId ? `entry:${entryId}` : `text:${text}`;

function numbered(loot: readonly SavedLoot[]): NumberedItem[] {
  const counts = new Map<string, number>();

  return loot.map(({ entryId, text, count = 1, carriers }) => {
    const item = { entryId: entryId ?? null, text: text?.trim() ?? null };
    const key = itemKeyOf(item);
    const number = (counts.get(key) ?? 0) + 1;
    counts.set(key, number);
    return { ...item, key, number, count, carriers: carriers ?? null };
  });
}

// An NPC with a character sheet of its own has both ids
const isOfParty = ({ characterId, npcId }: LootFighter) => characterId !== null && npcId === null;

const wasDefeated = (fighter: LootFighter) => fighter.isOut || isDown(fighter);

export function lootLines({ combatants, npcLoot, fighters, removed, marks }: FightLootInput): LootLine[] {
  const saved = new Map(marks.map((mark) => [lootKeyOf(mark), mark]));
  const present = new Set(fighters.map(({ id }) => id));
  const everyone: Member[] = [
    ...fighters.map((fighter) => ({ fighter, isRemoved: false })),
    ...removed.filter(({ id }) => !present.has(id)).map((fighter) => ({ fighter, isRemoved: true })),
  ].filter(({ fighter }) => !isOfParty(fighter));
  const names = groupedBy(everyone, ({ fighter }) => fighter.name);
  const lines = new Map<string, Omit<LootLine, 'key' | 'units'> & { units: LootUnit[] }>();
  const listed = new Set<string>();

  const add = (
    { key, entryId, text, number, count }: Omit<NumberedItem, 'carriers'>,
    { fighter, isRemoved }: Member,
  ) => {
    const unit = { fighterId: fighter.id, entryId, text, number };
    const mark = saved.get(lootKeyOf(unit));
    listed.add(lootKeyOf(unit));
    const isNumbered = fighter.number > 1 || names.get(fighter.name)!.length > 1;
    const lineKey = `${key}#${count}`;
    const line = lines.get(lineKey) ?? { entryId, text, count, units: [] };
    lines.set(lineKey, line);
    line.units.push({
      ...unit,
      rolls: mark?.rolls ?? [],
      isHandedOut: mark?.isHandedOut ?? false,
      characterId: mark?.characterId ?? null,
      origin: { name: fighter.name, number: isNumbered ? fighter.number : null },
      isDefeated: isRemoved || wasDefeated(fighter),
    });
  };

  const share = (item: NumberedItem, members: readonly Member[]) => {
    const { entryId, text, number, carriers } = item;
    const isGiven = ({ fighter }: Member) =>
      saved.get(lootKeyOf({ fighterId: fighter.id, entryId, text, number }))?.isHandedOut ?? false;
    // What was given counts first, so that it never comes back as open with another opponent
    const holders = [
      ...members.filter(isGiven),
      ...members.filter((member) => !isGiven(member) && (!member.isRemoved || wasDefeated(member.fighter))),
    ].slice(0, carriers ?? undefined);
    members.filter((member) => holders.includes(member)).forEach((member) => add(item, member));
  };

  const shareAll = (own: readonly SavedLoot[], members: readonly Member[]) => {
    const [first] = members;
    if (!first) {
      return;
    }
    const { npcId, side } = first.fighter;
    const ofArticle = npcId && side === FighterSide.Enemy ? (npcLoot.get(npcId) ?? []) : [];
    const items = [...own, ...ofArticle.map(({ entryId, text, count }) => ({ entryId, text, count }))];
    numbered(items).forEach((item) =>
      share(
        item,
        members.toSorted((left, right) => left.fighter.number - right.fighter.number),
      ),
    );
  };

  const isOf = (id: string) => (member: Member) => member.fighter.combatantId === id;
  combatants.forEach(({ id, loot }) => shareAll(loot, everyone.filter(isOf(id))));
  // Who joined the fight only has the loot of its article
  everyone
    .filter((member) => !combatants.some(({ id }) => isOf(id)(member)))
    .forEach((member) => shareAll([], [member]));

  // What was handed out stays listed, also when the encounter has changed since
  marks
    .filter((mark) => mark.isHandedOut && !listed.has(lootKeyOf(mark)))
    .forEach((mark) => {
      const member = everyone.find(({ fighter }) => fighter.id === mark.fighterId);
      if (member) {
        add({ ...mark, key: itemKeyOf(mark), count: 1 }, member);
      }
    });

  return [...lines].map(([key, line]) => ({ key, ...line }));
}

export function linesWith(lines: readonly LootLine[], isWanted: (unit: LootUnit) => boolean): LootLine[] {
  return lines.map((line) => ({ ...line, units: line.units.filter(isWanted) })).filter(({ units }) => units.length > 0);
}

export function defeatedFirst(lines: readonly LootLine[]): LootLine[] {
  return lines.map((line) => ({
    ...line,
    units: line.units.toSorted((left, right) => Number(right.isDefeated) - Number(left.isDefeated)),
  }));
}

export function originText(units: readonly LootUnit[]): string {
  const origins = groupedBy(units, ({ origin }) => origin.name);

  return [...origins]
    .map(([name, same]) => {
      const numbers = [...new Set(same.flatMap(({ origin }) => origin.number ?? []))];
      return numbers.length > 0 ? `${name} ${numbers.join(', ')}` : name;
    })
    .join(' \u00b7 ');
}

export function isRolled({ rolls }: LootMark, expressions: number): boolean {
  return expressions > 0 && rolls.length === expressions;
}

export function rollTotals(marks: readonly LootMark[]): number[] {
  const [first] = marks;
  return first ? first.rolls.map((_, position) => marks.reduce((sum, { rolls }) => sum + rolls[position]!, 0)) : [];
}
