import { useCallback, useState } from 'react';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { mergePatch, type PatchOf, type PlayPatch } from './merge-patch';
import type { SheetPlay } from './sheet-play';
import { useUndoableSheetPlay } from './use-undoable-sheet-play';

export type LocalSheetPlay = { values: CharacterPlay; play: SheetPlay };

export function useLocalSheetPlay({ initial }: { initial: CharacterPlay }): LocalSheetPlay {
  const [played, setPlayed] = useState<CharacterPlay | null>(null);
  const values = played ?? initial;
  const changeCurrent = useCallback(
    (patchOf: PatchOf) =>
      setPlayed((played) => {
        const current = played ?? initial;
        return mergePatch(current, patchOf(current));
      }),
    [initial],
  );
  const save = useCallback(
    (patch: PlayPatch) => {
      changeCurrent(() => patch);
      return Promise.resolve(true);
    },
    [changeCurrent],
  );
  const play = useUndoableSheetPlay({ values, isFrozen: false, save, changeCurrent });

  return { values, play };
}
