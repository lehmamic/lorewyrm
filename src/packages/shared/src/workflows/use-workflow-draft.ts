import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import type { FindEntry } from '@lorewyrm/plugin-api';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useSaveCharacterDraftMutation } from '../characters/use-save-character-draft-mutation';
import { useMutationQueue } from '../relay/use-mutation-queue';
import { MutationError } from '../relay/use-promise-mutation';
import {
  reduceWithEntries,
  type WorkflowDraftAction,
  workflowDraftReducer,
  type WorkflowDraftState,
} from './workflow-draft';

export const autosaveDelay = 600;

export const SaveStatus = {
  Idle: 'idle' as SaveStatus,
  Saving: 'saving' as SaveStatus,
  Saved: 'saved' as SaveStatus,
  Failed: 'failed' as SaveStatus,
};
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

const unsaved = '';

type SavedDraft = { stepId: string; state: string; name: string | null };

function toSavedDraft({ stepId, character, name }: WorkflowDraftState): SavedDraft {
  const { additions: _, ...sent } = character;
  return { stepId, state: JSON.stringify(sent), name: name.trim() || null };
}

function isSame(left: SavedDraft, right: SavedDraft): boolean {
  return left.stepId === right.stepId && left.state === right.state && left.name === right.name;
}

export function useWorkflowDraft(
  { characterId, stateVersion: loadedStateVersion }: { characterId: string; stateVersion: string },
  initial: WorkflowDraftState,
  savedStepId: string,
  find: FindEntry,
) {
  const [stateVersion] = useState(loadedStateVersion);
  const [state, dispatch] = useReducer(
    (current: WorkflowDraftState, action: WorkflowDraftAction) => reduceWithEntries(current, action, find),
    initial,
  );
  const { execute } = useSaveCharacterDraftMutation();
  const { enqueue } = useMutationQueue();
  const [status, setStatus] = useState<SaveStatus>(SaveStatus.Idle);
  const [saved, setSaved] = useState<SavedDraft>(() => ({ ...toSavedDraft(initial), stepId: savedStepId }));
  const isSaved = useMemo(() => isSame(toSavedDraft(state), saved), [saved, state]);
  useAnnounceUnsavedInput(!isSaved);
  const [refusal, setRefusal] = useState<string | null>(null);
  const current = useRef(initial);
  const latest = useRef<SavedDraft>(toSavedDraft(initial));
  const sent = useRef<SavedDraft>({ ...toSavedDraft(initial), stepId: savedStepId });

  const flush = useCallback((): Promise<boolean> => {
    const draft = latest.current;
    const isUnchanged = isSame(draft, sent.current);
    if (!isUnchanged) {
      sent.current = draft;
      setStatus(SaveStatus.Saving);
    }
    return enqueue(() =>
      isUnchanged ? Promise.resolve() : execute({ input: { id: characterId, stateVersion, ...draft } }),
    ).then(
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
        setRefusal(error instanceof MutationError ? error.message : null);
        return false;
      },
    );
  }, [characterId, enqueue, execute, stateVersion]);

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
    const timer = window.setTimeout(() => void flush(), autosaveDelay);
    return () => window.clearTimeout(timer);
  }, [flush, state]);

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

  return { state, dispatch, goTo, flush, status, refusal };
}
