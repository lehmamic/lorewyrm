import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useUnsavedInput } from '@lorewyrm/shared';

import { useAppUpdates } from './app-stores-context';

// A reload would lose unsaved input, so it answers with why it does not reload
export function useReload(): () => string | null {
  const { t } = useLingui();
  const updates = useAppUpdates();
  const unsavedInput = useUnsavedInput();

  return useCallback(() => {
    if (unsavedInput?.exists()) {
      return t`There are unsaved changes. Save or discard them first.`;
    }
    updates.reload();
    return null;
  }, [t, unsavedInput, updates]);
}
