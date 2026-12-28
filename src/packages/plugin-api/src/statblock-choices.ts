import type { StatblockChoice, StatblockReadRequest } from './v1/schema-types.ts';

export type StatblockPicks = NonNullable<StatblockReadRequest['choices']>;

export type SettledStatblockChoices = { offered: StatblockChoice[]; choices: StatblockPicks };

export function withStatblockChoices(entry: StatblockReadRequest, choices: StatblockPicks): StatblockReadRequest {
  const { choices: _, ...request } = entry;
  return Object.keys(choices).length > 0 ? { ...request, choices } : request;
}

export function offeredPicks(offered: readonly StatblockChoice[], picks: StatblockPicks): StatblockPicks {
  return Object.fromEntries(
    Object.entries(picks).flatMap(([id, selection]) => {
      const choice = offered.find((one) => one.id === id);
      const options = [...new Set(selection.options)]
        .filter((option) => choice?.options.some((one) => one.id === option))
        .slice(0, choice?.count);
      return options.length > 0 ? [[id, { options }] as const] : [];
    }),
  );
}

// Why it ends: a pass only drops picks.
export async function settleStatblockChoices(
  ask: (choices: StatblockPicks) => StatblockChoice[] | Promise<StatblockChoice[]>,
  picks: StatblockPicks,
): Promise<SettledStatblockChoices> {
  const offered = await ask(picks);
  const choices = offeredPicks(offered, picks);
  return samePicks(choices, picks) ? { offered, choices } : settleStatblockChoices(ask, choices);
}

function samePicks(left: StatblockPicks, right: StatblockPicks): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
