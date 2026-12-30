import { useEffect } from 'react';

import type { CharacterDraft, Workflow } from '@lorewyrm/plugin-api';

import type { OfferedChoice } from '../features/offered-choices';
import { traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
import { useStepInputs } from './step-inputs';
import { lockedChanges, type WorkflowDraftAction } from './workflow-draft';

// A swap that is taken back leaves its follow-up changed although no step asks for it any more.
export function useLockedChoices(
  workflow: Workflow,
  character: CharacterDraft,
  offered: readonly OfferedChoice[],
  isAnswered: boolean,
  find: PackFind,
  dispatch: (action: WorkflowDraftAction) => void,
) {
  const kept = useStepInputs().kept?.choices;

  useEffect(() => {
    // An entry that still loads hides its choices.
    if (workflow.kind !== 'advance' || !kept || !isAnswered) {
      return;
    }
    const traced = traceEntries(character, find);
    if (traced.some(({ entry }) => !entry)) {
      return;
    }
    const keysOf = (choices: readonly { key: string }[]) => new Set(choices.map(({ key }) => key));
    const locked = lockedChanges(character, kept, keysOf(offered), keysOf(traced.flatMap((entry) => entry.choices)));
    if (Object.keys(locked).length > 0) {
      dispatch({ type: 'restoreChoices', choices: locked });
    }
  }, [character, dispatch, find, isAnswered, kept, offered, workflow.kind]);
}
