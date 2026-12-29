import type { CharacterPlay, DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

import type { PlayPatch } from './merge-patch';
import { returnAtRest } from './resource-recharge';
import { spendsOf } from './rest-spends';

export type SpentDice = { patch: PlayPatch; restored: number };

export type DiceRolls = Readonly<Record<string, readonly number[]>>;

export function restPatch(rest: SheetRest, stats: DerivedStats, play: CharacterPlay, rolls: DiceRolls = {}): SpentDice {
  const used: Record<string, number | null> = {};
  let restored = 0;

  for (const { resource, restores, bonus } of spendsOf(rest)) {
    const rolled = rolls[resource] ?? [];
    if (rolled.length === 0) {
      continue;
    }
    const missing =
      used[restores] === undefined
        ? Math.min(play.used?.[restores] ?? 0, stats.resources?.[restores]?.max ?? Infinity)
        : (used[restores] ?? 0);
    const healed = Math.min(
      missing,
      rolled.reduce((total, roll) => total + Math.max(1, roll + (stats.values[bonus] ?? 0)), 0),
    );
    restored += healed;
    used[resource] = (play.used?.[resource] ?? 0) + rolled.length;
    used[restores] = missing - healed || null;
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
