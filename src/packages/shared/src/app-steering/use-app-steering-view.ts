import { useCallback } from 'react';

import { useLinkIndex } from '../links/link-index-context';
import { useOpenEntry } from '../links/open-entry-context';
import { useCurrentView } from '../routing/use-current-view';
import type { AppSteeringView } from './create-app-steering';
import { useUnsavedInput } from './unsaved-input-context';

export function useAppSteeringView(): () => AppSteeringView {
  const view = useCurrentView();
  const reference = useOpenEntry();
  const index = useLinkIndex();
  const unsavedInput = useUnsavedInput();

  return useCallback(
    () => ({
      ...view,
      openEntry: reference && { ...reference, title: index?.find(reference)?.name ?? null },
      hasUnsavedInput: unsavedInput?.exists() ?? false,
    }),
    [index, reference, unsavedInput, view],
  );
}
