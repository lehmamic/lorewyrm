import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { FailureKind, failureOf } from '../relay/failure';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { PackFind } from '../rule-engine/pack-find';
import {
  reduceWithEntries,
  type WorkflowDraftAction,
  workflowDraftReducer,
  type WorkflowDraftState,
} from './workflow-draft';
import type { WorkflowDraftSave, WorkflowSaving } from './workflow-saving';

export const autosaveDelay = 600;

export const SaveStatus = {
  Idle: 'idle' as SaveStatus,
  Saving: 'saving' as SaveStatus,
  Saved: 'saved' as SaveStatus,
  Failed: 'failed' as SaveStatus,
};
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

const unsaved = '';

function toSavedDraft({ stepId, resumeStepId, character, name }: WorkflowDraftState): WorkflowDraftSave {
  const { additions: _, ...sent } = character;
  return { stepId: resumeStepId ?? stepId, state: JSON.stringify(sent), name: name.trim() || null };
}

function isSame(left: WorkflowDraftSave, right: WorkflowDraftSave): boolean {
  return left.stepId === right.stepId && left.state === right.state && left.name === right.name;
}

export function useWorkflowDraft(
  { saveDraft, autosaveDelay: delay = autosaveDelay }: WorkflowSaving,
  initial: WorkflowDraftState,
  savedStepId: string,
  find: PackFind,
) {
  const [state, dispatch] = useReducer(
    (current: WorkflowDraftState, action: WorkflowDraftAction) => reduceWithEntries(current, action, find),
    initial,
  );
  const { enqueue } = useMutationQueue();
  const [status, setStatus] = useState<SaveStatus>(SaveStatus.Idle);
  const [saved, setSaved] = useState<WorkflowDraftSave>(() => ({ ...toSavedDraft(initial), stepId: savedStepId }));
  const isSaved = useMemo(() => isSame(toSavedDraft(state), saved), [saved, state]);
  useAnnounceUnsavedInput(!isSaved);
  const [refusal, setRefusal] = useState<unknown>(null);
  const current = useRef(initial);
  const latest = useRef<WorkflowDraftSave>(toSavedDraft(initial));
  const sent = useRef<WorkflowDraftSave>({ ...toSavedDraft(initial), stepId: savedStepId });

  const flush = useCallback((): Promise<boolean> => {
    const draft = latest.current;
    const isUnchanged = isSame(draft, sent.current);
    if (!isUnchanged) {
      sent.current = draft;
      setStatus(SaveStatus.Saving);
    }
    return enqueue(() => (isUnchanged ? Promise.resolve() : saveDraft(draft))).then(
      () => {
        setSaved(draft);
        if (sent.current === draft) {
          setStatus(SaveStatus.Saved);
          setRefusal(null);
        }
        return sent.current.stepId !== unsaved;
      },
      (error: unknown) => {
        if (sent.current === draft) {
          sent.current = { ...draft, stepId: unsaved };
        }
        setStatus(SaveStatus.Failed);
        setRefusal(failureOf(error).kind === FailureKind.Unknown ? null : error);
        return false;
      },
    );
  }, [enqueue, saveDraft]);

  // For a change of the character beside the draft, the server refuses changes that overlap.
  const runAfterSave = useCallback(
    async (change: () => Promise<unknown>) => {
      const saving = flush();
      await enqueue(async () => {
        if (await saving) {
          await change();
        }
      });
      return saving;
    },
    [enqueue, flush],
  );

  useEffect(() => {
    if (state.isCleanupPending) {
      dispatch({ type: 'cleanUp' });
    }
  }, [find, state.isCleanupPending]);

  const goTo = useCallback(
    (stepId: string) => {
      const action = { type: 'goTo', stepId } as const;
      dispatch(action);
      latest.current = toSavedDraft(workflowDraftReducer(current.current, action));
      void flush();
    },
    [flush],
  );

  useEffect(() => {
    current.current = state;
    latest.current = toSavedDraft(state);
    if (isSame(latest.current, sent.current)) {
      return;
    }
    const timer = window.setTimeout(() => void flush(), delay);
    return () => window.clearTimeout(timer);
  }, [delay, flush, state]);

  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        void flush();
      }
    };
    const save = () => void flush();
    document.addEventListener('visibilitychange', saveWhenHidden);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [flush]);

  return { state, dispatch, goTo, flush, runAfterSave, status, refusal };
}
