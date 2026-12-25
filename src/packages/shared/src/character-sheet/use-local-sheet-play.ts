import { useCallback, useState } from 'react';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { mergePatch, type PlayPatch } from './merge-patch';
import type { SheetPlay } from './sheet-play';
import { useUndoableSheetPlay } from './use-undoable-sheet-play';

export type LocalSheetPlay = { values: CharacterPlay; play: SheetPlay; reset: () => void };

export function useLocalSheetPlay({ initial }: { initial: CharacterPlay }): LocalSheetPlay {
  const [values, setValues] = useState(initial);
  const save = useCallback((patch: PlayPatch) => {
    setValues((current) => mergePatch(current, patch));
    return Promise.resolve(true);
  }, []);
  const play = useUndoableSheetPlay({ values, isFrozen: false, save });
  const reset = useCallback(() => setValues(initial), [initial]);

  return { values, play, reset };
}
