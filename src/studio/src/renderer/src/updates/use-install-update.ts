import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useUnsavedInput } from '@lorewyrm/shared';

import { UpdateRefusal } from './update-store';
import { useUpdateStore } from './update-store-context';

export function useInstallUpdate(): () => Promise<UpdateRefusal | null> {
  const store = useUpdateStore();
  const unsavedInput = useUnsavedInput();

  return useCallback(() => store.install(() => unsavedInput?.exists() ?? false), [store, unsavedInput]);
}

export function useRefusalText(): (refusal: UpdateRefusal) => string {
  const { t } = useLingui();

  return useCallback(
    (refusal) => {
      switch (refusal) {
        case UpdateRefusal.UnsavedInput:
          return t`There are unsaved changes. Save or discard them first.`;
        case UpdateRefusal.AgentBusy:
          return t`An agent is still working. End its session or wait until it is done.`;
        case UpdateRefusal.SavePending:
          return t`A change is still being saved. Try again in a moment.`;
        default:
          return t`The update could not be installed. Try again later.`;
      }
    },
    [t],
  );
}
