import { useLingui } from '@lingui/react/macro';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useDiscardCharacterWorkflowMutation } from './use-discard-character-workflow-mutation';
import { useSaveCharacterDraftMutation } from './use-save-character-draft-mutation';
import { useStartCharacterWorkflowMutation } from './use-start-character-workflow-mutation';

type OpenDraft = { readonly workflowId: string; readonly stepId: string; readonly state: string };

export function useDiscardWorkflow() {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const discard = useDiscardCharacterWorkflowMutation();
  const start = useStartCharacterWorkflowMutation();
  const save = useSaveCharacterDraftMutation();

  const restore = async (id: string, name: string | null, { workflowId, stepId, state }: OpenDraft) => {
    try {
      await start.execute({ input: { id, workflowId } });
      await save.execute({ input: { id, stepId, name, state } });
    } catch (error) {
      showError(error);
    }
  };

  const execute = async (id: string, name: string | null, draft: OpenDraft) => {
    try {
      await discard.execute({ input: { id } });
      showUndo({ title: t`Discarded the changes`, onUndo: () => void restore(id, name, draft) });
    } catch (error) {
      showError(error);
    }
  };

  return { execute, isProcessing: discard.isProcessing };
}
