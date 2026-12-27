import { useMemo, useState } from 'react';

import type { Locale } from '../i18n/locale';
import type { WorkflowSaving } from '../workflows/workflow-saving';
import { useCompleteCharacterWorkflowMutation } from './use-complete-character-workflow-mutation';
import { useSaveCharacterDraftMutation } from './use-save-character-draft-mutation';

export function useServerWorkflowSaving(
  characterId: string,
  loadedStateVersion: string,
  locale: Locale,
): WorkflowSaving {
  const [stateVersion] = useState(loadedStateVersion);
  const { execute: save } = useSaveCharacterDraftMutation();
  const { execute: complete } = useCompleteCharacterWorkflowMutation();

  return useMemo(
    () => ({
      saveDraft: (draft) => save({ input: { id: characterId, stateVersion, ...draft } }),
      complete: () => complete({ input: { id: characterId, locale } }),
    }),
    [characterId, complete, locale, save, stateVersion],
  );
}
