import { useMemo } from 'react';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { useUndoToast } from '../feedback/use-undo-toast';
import { inversePatch, type PatchOf, type PlayPatch } from './merge-patch';
import type { SheetPlay, UndoableChange } from './sheet-play';

type UndoableSheetPlay = {
  values: CharacterPlay;
  isFrozen: boolean;
  save: (patch: PlayPatch) => Promise<boolean>;
  changeCurrent: (patchOf: PatchOf) => Promise<boolean>;
};

export function useUndoableSheetPlay({ values, isFrozen, save, changeCurrent }: UndoableSheetPlay): SheetPlay {
  const showUndo = useUndoToast();

  return useMemo(
    (): SheetPlay => ({
      isFrozen,
      change: (patch) => void save(patch),
      changeCurrent: (patchOf) => void changeCurrent(patchOf),
      changeWithUndo: ({ title, description, onSaved, onUndone, ...change }: UndoableChange) => {
        const undoPatch =
          typeof change.patch === 'function'
            ? change.undoPatch
            : (change.undoPatch ?? inversePatch(values, change.patch));
        const saving = typeof change.patch === 'function' ? changeCurrent(change.patch) : save(change.patch);
        return saving.then((isSaved) => {
          if (!isSaved) {
            return false;
          }
          onSaved?.();
          showUndo({
            title,
            description,
            onUndo: () => {
              onUndone?.();
              if (typeof undoPatch === 'function') {
                void changeCurrent(undoPatch);
              } else if (undoPatch) {
                void save(undoPatch);
              }
            },
          });
          return true;
        });
      },
    }),
    [changeCurrent, isFrozen, save, showUndo, values],
  );
}
