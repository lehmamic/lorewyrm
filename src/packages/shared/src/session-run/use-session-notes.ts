import { useCallback, useEffect, useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { useSessionNotes_session$key } from './__generated__/useSessionNotes_session.graphql';
import { useChangeSessionNotesMutation } from './use-change-session-notes-mutation';

const saveDelayInMilliseconds = 1_000;

export const NotesStatus = {
  Saved: 'saved' as NotesStatus,
  Saving: 'saving' as NotesStatus,
  Failed: 'failed' as NotesStatus,
};
export type NotesStatus = 'saved' | 'saving' | 'failed';

export type SessionNotes = {
  text: string;
  status: NotesStatus;
  write: (text: string) => void;
  flush: () => void;
};

export function useSessionNotes(sessionRef: useSessionNotes_session$key): SessionNotes {
  const showError = useErrorToast();
  const { enqueue } = useMutationQueue();
  const { execute } = useChangeSessionNotesMutation();
  const { id, run } = useFragment(
    graphql`
      fragment useSessionNotes_session on Session {
        id
        run {
          notes
        }
      }
    `,
    sessionRef,
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  useAnnounceUnsavedInput(draft !== null);
  const unsaved = useRef<string | null>(null);
  const newestFlush = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const notes = unsaved.current;

    if (notes === null) {
      return;
    }
    const ticket = ++newestFlush.current;
    unsaved.current = null;
    setHasFailed(false);
    enqueue(() => execute({ input: { id, notes } })).then(
      () => setDraft((current) => (current === notes ? null : current)),
      (error: unknown) => {
        if (ticket === newestFlush.current) {
          unsaved.current ??= notes;
          setHasFailed(true);
        }
        showError(error);
      },
    );
  }, [enqueue, execute, id, showError]);

  const write = useCallback(
    (text: string) => {
      unsaved.current = text;
      setDraft(text);
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, saveDelayInMilliseconds);
    },
    [flush],
  );

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };

    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', flushWhenHidden);
      flush();
    };
  }, [flush]);

  return {
    text: draft ?? run?.notes ?? '',
    status: draft === null ? NotesStatus.Saved : hasFailed ? NotesStatus.Failed : NotesStatus.Saving,
    write,
    flush,
  };
}
