import type { CharacterPlay, DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

export type RestSpend = NonNullable<SheetRest['spend']>;

export type DiceCounts = Readonly<Record<string, number>>;

export function spendsOf({ spend, spends = [] }: SheetRest): readonly RestSpend[] {
  return spend ? [spend] : spends;
}

export function shownSpends(rest: SheetRest, { resources = {} }: DerivedStats): readonly RestSpend[] {
  return rest.spend ? [rest.spend] : spendsOf(rest).filter(({ resource }) => (resources[resource]?.max ?? 0) > 0);
}

export function diceLeft({ resource }: RestSpend, stats: DerivedStats, play: CharacterPlay): number {
  return Math.max(0, (stats.resources?.[resource]?.max ?? 0) - (play.used?.[resource] ?? 0));
}

export function rollableDice(rest: SheetRest, stats: DerivedStats, dice: DiceCounts): DiceCounts {
  return Object.fromEntries(
    shownSpends(rest, stats)
      .filter(({ sides }) => (stats.values[sides] ?? 0) > 0)
      .map(({ resource }) => [resource, dice[resource] ?? 0]),
  );
}
