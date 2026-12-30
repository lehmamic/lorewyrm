import { createContext, useContext } from 'react';

import type { PatchOf, PlayPatch } from './merge-patch';

export type UndoableChange = {
  title: string;
  description?: string;
  onSaved?: () => void;
  onUndone?: () => void;
} & ({ patch: PlayPatch; undoPatch?: PlayPatch | PatchOf } | { patch: PatchOf; undoPatch: PatchOf });

export type SheetPlay = {
  isFrozen: boolean;
  change: (patch: PlayPatch) => void;
  changeCurrent: (patchOf: PatchOf) => void;
  changeWithUndo: (change: UndoableChange) => Promise<boolean>;
};

const SheetPlayContext = createContext<SheetPlay | null>(null);

export const SheetPlayProvider = SheetPlayContext.Provider;

export function useSheetPlay(): SheetPlay | null {
  return useContext(SheetPlayContext);
}
