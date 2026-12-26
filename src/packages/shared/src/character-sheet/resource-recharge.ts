import type { CharacterPlay, DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

export type Resource = NonNullable<DerivedStats['resources']>[string];
export type RechargeAmount = number | 'all';
export type RestRecharge = { rest: SheetRest; amount: RechargeAmount };
export type ReturnedUses = { key: string; count: number; max: number; isLimited: boolean };

type Recharge = NonNullable<Resource['recharges']>[number];

const isGreater = (amount: RechargeAmount, other: RechargeAmount) =>
  other !== 'all' && (amount === 'all' || amount > other);

const rechargesOfPlugin = ({ recharge, recharges }: Resource): readonly Recharge[] =>
  recharges ?? (recharge ? [{ rest: recharge, amount: 'all' }] : []);

const decidingRecharge = (recharges: readonly Recharge[], rest: SheetRest): Recharge | null =>
  recharges
    .filter((recharge) => rest.recharge.includes(recharge.rest))
    .reduce<Recharge | null>((best, next) => (best && !isGreater(next.amount, best.amount) ? best : next), null);

export function amountAtRest(resource: Resource, rest: SheetRest): RechargeAmount | null {
  return decidingRecharge(rechargesOfPlugin(resource), rest)?.amount ?? null;
}

export function rechargesOf(rests: readonly SheetRest[], resource: Resource): RestRecharge[] {
  const recharges = rechargesOfPlugin(resource);
  const shown = new Set<Recharge>();
  return rests.flatMap((rest) => {
    const recharge = decidingRecharge(recharges, rest);
    if (!recharge || shown.has(recharge)) {
      return [];
    }
    shown.add(recharge);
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

export function returnedUses(rest: SheetRest, stats: DerivedStats, play: CharacterPlay, dice = 0): ReturnedUses[] {
  return Object.entries(stats.resources ?? {}).flatMap(([key, resource]) => {
    const used = play.used?.[key] ?? 0;
    const returned = returnAtRest(resource, rest, used, key === rest.spend?.resource ? used + dice : used);
    return returned && returned.count > 0
      ? [{ key, count: returned.count, max: resource.max, isLimited: returned.isLimited }]
      : [];
  });
}
