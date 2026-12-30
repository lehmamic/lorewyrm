import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import type { SheetPlay } from '../sheet-play';
import { callTurn, undoCall } from './holding-patches';

// The turn counts from what is saved, somebody else may have called one meanwhile.
export function useCallTurn(play: SheetPlay | null) {
  const { t } = useLingui();

  return useCallback(
    () => void play?.changeWithUndo({ title: t`Turn called`, patch: callTurn, undoPatch: undoCall }),
    [play, t],
  );
}
