import type { CharacterPlay, DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

import type { DiceCounts } from './rest-spends';

export type Resource = NonNullable<DerivedStats['resources']>[string];
export type RechargeAmount = number | 'all';
export type RestRecharge = { rest: SheetRest; amount: RechargeAmount };
export type ReturnedUses = { key: string; count: number; max: number; isLimited: boolean };

type Recharge = NonNullable<Resource['recharges']>[number];

const isGreater = (amount: RechargeAmount, other: RechargeAmount) =>
  other !== 'all' && (amount === 'all' || amount > other);

const rechargesOfPlugin = ({ recharge, recharges }: Resource): readonly Recharge[] =>
  recharges ?? (recharge ? [{ rest: recharge, amount: 'all' }] : []);

function decidingRecharges(recharges: readonly Recharge[], rest: SheetRest): Recharge[] {
  const matching = recharges.filter((recharge) => rest.recharge.includes(recharge.rest));
  return matching.filter(({ amount }) => !matching.some((other) => isGreater(other.amount, amount)));
}

const isSame = (recharges: readonly Recharge[], others: readonly Recharge[]) =>
  recharges.length === others.length && recharges.every((recharge, index) => recharge === others[index]);

export function amountAtRest(resource: Resource, rest: SheetRest): RechargeAmount | null {
  return decidingRecharges(rechargesOfPlugin(resource), rest)[0]?.amount ?? null;
}

export function rechargesOf(rests: readonly SheetRest[], resource: Resource): RestRecharge[] {
  const recharges = rechargesOfPlugin(resource);
  const shown: Recharge[][] = [];
  return rests.flatMap((rest) => {
    const deciding = decidingRecharges(recharges, rest);
    const [recharge] = deciding;
    if (!recharge || shown.some((earlier) => isSame(earlier, deciding))) {
      return [];
    }
    shown.push(deciding);
    return [{ rest, amount: recharge.amount }];
  });
}

export function returnAtRest(resource: Resource, rest: SheetRest, usedBefore: number, usedNow: number) {
  const amount = amountAtRest(resource, rest);
  if (amount === null || !(amount === 'all' ? usedBefore : usedNow)) {
    return null;
  }
  const used = Math.min(usedNow, resource.max);
  const count = amount === 'all' ? used : Math.min(amount, used);
  return { count, left: used - count, isLimited: amount !== 'all' };
}

export function returnedUses(
  rest: SheetRest,
  stats: DerivedStats,
  play: CharacterPlay,
  dice: DiceCounts = {},
): ReturnedUses[] {
  return Object.entries(stats.resources ?? {}).flatMap(([key, resource]) => {
    const used = play.used?.[key] ?? 0;
    const returned = returnAtRest(resource, rest, used, used + (dice[key] ?? 0));
    return returned && returned.count > 0
      ? [{ key, count: returned.count, max: resource.max, isLimited: returned.isLimited }]
      : [];
  });
}
