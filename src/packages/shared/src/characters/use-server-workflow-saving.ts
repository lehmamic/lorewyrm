import { useMemo, useState } from 'react';

import type { Locale } from '../i18n/locale';
import type { WorkflowSaving } from '../workflows/workflow-saving';
import { useCompleteCharacterWorkflowMutation } from './use-complete-character-workflow-mutation';
import { useReturnToPreviousLevelMutation } from './use-return-to-previous-level-mutation';
import { useSaveCharacterDraftMutation } from './use-save-character-draft-mutation';

export function useServerWorkflowSaving(
  characterId: string,
  loadedStateVersion: string,
  locale: Locale,
  level: number | undefined,
): WorkflowSaving {
  const [stateVersion] = useState(loadedStateVersion);
  const { execute: save } = useSaveCharacterDraftMutation();
  const { execute: complete } = useCompleteCharacterWorkflowMutation();
  const { execute: returnToPreviousLevel } = useReturnToPreviousLevelMutation();

  return useMemo(
    () => ({
      saveDraft: (draft) => save({ input: { id: characterId, stateVersion, ...draft } }),
      complete: () => complete({ input: { id: characterId, locale, level } }),
      returnToPreviousLevel: () => returnToPreviousLevel({ input: { id: characterId, level } }),
    }),
    [characterId, complete, level, locale, returnToPreviousLevel, save, stateVersion],
  );
}
