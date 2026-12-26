import type { CharacterPlay, DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

import type { PlayPatch } from './merge-patch';
import { returnAtRest } from './resource-recharge';

export type SpentDice = { patch: PlayPatch; restored: number };

export function diceLeft(rest: SheetRest, stats: DerivedStats, play: CharacterPlay): number {
  const key = rest.spend?.resource;
  return key ? Math.max(0, (stats.resources?.[key]?.max ?? 0) - (play.used?.[key] ?? 0)) : 0;
}

export function rollableDice(rest: SheetRest, stats: DerivedStats, dice: number): { count: number; sides: number } {
  const sides = stats.values[rest.spend?.sides ?? ''] ?? 0;
  return { count: sides > 0 ? dice : 0, sides };
}

export function restPatch(
  rest: SheetRest,
  stats: DerivedStats,
  play: CharacterPlay,
  rolls: readonly number[] = [],
): SpentDice {
  const used: Record<string, number | null> = {};
  let restored = 0;

  if (rest.spend && rolls.length > 0) {
    const { resource, restores, bonus } = rest.spend;
    const missing = Math.min(play.used?.[restores] ?? 0, stats.resources?.[restores]?.max ?? Infinity);
    const healing = rolls.reduce((total, roll) => total + Math.max(1, roll + (stats.values[bonus] ?? 0)), 0);
    restored = Math.min(missing, healing);
    used[resource] = (play.used?.[resource] ?? 0) + rolls.length;
    used[restores] = missing - restored || null;
  }
  for (const [key, resource] of Object.entries(stats.resources ?? {})) {
    const before = play.used?.[key] ?? 0;
    const returned = returnAtRest(resource, rest, before, used[key] === undefined ? before : (used[key] ?? 0));
    if (returned) {
      used[key] = returned.left || null;
    }
  }
  const values = (rest.clears ?? []).filter((key) => play.values?.[key] !== undefined).map((key) => [key, null]);
  const conditions = (rest.lowersConditions ?? []).flatMap((id) => {
    const level = play.conditions?.[id];
    return level === undefined ? [] : [[id, level > 1 ? level - 1 : null]];
  });

  return {
    restored,
    patch: {
      ...(Object.keys(used).length > 0 ? { used } : {}),
      ...(values.length > 0 ? { values: Object.fromEntries(values) as Record<string, null> } : {}),
      ...(conditions.length > 0 ? { conditions: Object.fromEntries(conditions) as Record<string, number | null> } : {}),
    },
  };
}
