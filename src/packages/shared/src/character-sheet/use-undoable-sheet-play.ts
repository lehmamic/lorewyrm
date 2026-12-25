import { useMemo } from 'react';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { useUndoToast } from '../feedback/use-undo-toast';
import { inversePatch, type PlayPatch } from './merge-patch';
import type { SheetPlay, UndoableChange } from './sheet-play';

type UndoableSheetPlay = {
  values: CharacterPlay;
  isFrozen: boolean;
  save: (patch: PlayPatch) => Promise<boolean>;
};

export function useUndoableSheetPlay({ values, isFrozen, save }: UndoableSheetPlay): SheetPlay {
  const showUndo = useUndoToast();

  return useMemo(
    (): SheetPlay => ({
      isFrozen,
      change: (patch) => void save(patch),
      changeWithUndo: ({
        title,
        description,
        patch,
        undoPatch = inversePatch(values, patch),
        onSaved,
        onUndone,
      }: UndoableChange) =>
        void save(patch).then((isSaved) => {
          if (!isSaved) {
            return;
          }
          onSaved?.();
          showUndo({
            title,
            description,
            onUndo: () => {
              onUndone?.();
              void save(undoPatch);
            },
          });
        }),
    }),
    [isFrozen, save, showUndo, values],
  );
}
