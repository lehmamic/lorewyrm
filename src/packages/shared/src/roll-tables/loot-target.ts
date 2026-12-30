import type { HandedItem } from './handed-items';

export type UndoHandOver = () => Promise<unknown>;

export type LootTarget = {
  id: string;
  name: string;
  // The id of the toast with the undo, for a target that goes away before it
  onUndoShown?: (toastId: string) => void;
  add: (items: readonly HandedItem[]) => Promise<UndoHandOver>;
};

export type LootTargetGroup = { label: string; targets: readonly LootTarget[] };

export type LootTargets =
  | { kind: 'direct'; target: LootTarget }
  | { kind: 'groups'; groups: readonly LootTargetGroup[] }
  // Everyone of the campaign, the combatants of these encounters first
  | { kind: 'campaign'; preferredEncounterIds?: readonly string[] };
