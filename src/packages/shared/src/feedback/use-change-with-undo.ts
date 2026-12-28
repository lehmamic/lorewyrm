import { useCallback } from 'react';

import { useErrorToast } from './use-error-toast';
import { useUndoToast } from './use-undo-toast';

export function useChangeWithUndo() {
  const showError = useErrorToast();
  const showUndo = useUndoToast();

  return useCallback(
    async (title: string, change: () => Promise<unknown>, undo: () => Promise<unknown>) => {
      try {
        await change();
        showUndo({ title, onUndo: () => void undo().catch(showError) });
      } catch (error) {
        showError(error);
      }
    },
    [showError, showUndo],
  );
}
