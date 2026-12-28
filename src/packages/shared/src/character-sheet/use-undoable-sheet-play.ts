import { useMemo } from 'react';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { useUndoToast } from '../feedback/use-undo-toast';
import { inversePatch, type PatchOf, type PlayPatch } from './merge-patch';
import type { SheetPlay, UndoableChange } from './sheet-play';

type UndoableSheetPlay = {
  values: CharacterPlay;
  isFrozen: boolean;
  save: (patch: PlayPatch) => Promise<boolean>;
  changeCurrent: (patchOf: PatchOf) => void;
};

export function useUndoableSheetPlay({ values, isFrozen, save, changeCurrent }: UndoableSheetPlay): SheetPlay {
  const showUndo = useUndoToast();

  return useMemo(
    (): SheetPlay => ({
      isFrozen,
      change: (patch) => void save(patch),
      changeCurrent,
      changeWithUndo: ({
        title,
        description,
        patch,
        undoPatch = inversePatch(values, patch),
        onSaved,
        onUndone,
      }: UndoableChange) =>
        save(patch).then((isSaved) => {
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
                changeCurrent(undoPatch);
              } else {
                void save(undoPatch);
              }
            },
          });
          return true;
        }),
    }),
    [changeCurrent, isFrozen, save, showUndo, values],
  );
}
