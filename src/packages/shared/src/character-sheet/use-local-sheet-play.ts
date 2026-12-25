import { useCallback, useState } from 'react';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { mergePatch, type PlayPatch } from './merge-patch';
import type { SheetPlay } from './sheet-play';
import { useUndoableSheetPlay } from './use-undoable-sheet-play';

export type LocalSheetPlay = { values: CharacterPlay; play: SheetPlay };

export function useLocalSheetPlay({ initial }: { initial: CharacterPlay }): LocalSheetPlay {
  const [played, setPlayed] = useState<CharacterPlay | null>(null);
  const values = played ?? initial;
  const save = useCallback(
    (patch: PlayPatch) => {
      setPlayed((current) => mergePatch(current ?? initial, patch));
      return Promise.resolve(true);
    },
    [initial],
  );
  const play = useUndoableSheetPlay({ values, isFrozen: false, save });

  return { values, play };
}
