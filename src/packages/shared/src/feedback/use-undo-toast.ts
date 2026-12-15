import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { showUndoToast, type UndoToastOptions } from './show-undo-toast';

export function useUndoToast() {
  const { t } = useLingui();
  const undoLabel = t`Undo`;

  return useCallback(
    (options: Omit<UndoToastOptions, 'undoLabel'>) => showUndoToast({ undoLabel, ...options }),
    [undoLabel],
  );
}
