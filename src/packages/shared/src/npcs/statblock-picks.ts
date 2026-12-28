import type { StatblockChoice, StatblockPicks } from '@lorewyrm/plugin-api';

export type SavedPick = { readonly choice: string; readonly options: readonly string[] };

export function picksOf(saved: readonly SavedPick[] | null | undefined): StatblockPicks {
  return Object.fromEntries((saved ?? []).map(({ choice, options }) => [choice, { options: [...options] }]));
}

export function savedPicksOf(picks: StatblockPicks): { choice: string; options: string[] }[] {
  return Object.entries(picks).flatMap(([choice, { options }]) =>
    options?.length ? [{ choice, options: [...options] }] : [],
  );
}

export function openPicks(choice: StatblockChoice, picks: StatblockPicks): number {
  return Math.max(0, choice.count - (picks[choice.id]?.options?.length ?? 0));
}

export function allOpenPicks(offered: readonly StatblockChoice[], picks: StatblockPicks): number {
  return offered.reduce((sum, choice) => sum + openPicks(choice, picks), 0);
}
