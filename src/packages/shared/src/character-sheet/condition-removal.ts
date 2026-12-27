import type { SheetPlay } from './sheet-play';

export type ConditionRemoval = { title: string; entryIds: readonly string[] };

export function removeConditions(play: SheetPlay, { title, entryIds }: ConditionRemoval): void {
  void play.changeWithUndo({ title, patch: { conditions: Object.fromEntries(entryIds.map((id) => [id, null])) } });
}
