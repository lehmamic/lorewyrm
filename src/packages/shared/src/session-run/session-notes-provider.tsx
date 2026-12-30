import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { sessionNotesProvider_session$key } from './__generated__/sessionNotesProvider_session.graphql';
import { type NotesDraft, SessionNotesActionsContext, SessionNotesStateContext } from './session-notes-context';
import { useChangeSessionNotesMutation } from './use-change-session-notes-mutation';

const saveDelayInMilliseconds = 1_000;

type Drafts = Readonly<Record<string, NotesDraft>>;

export function SessionNotesProvider({ children }: { children: ReactNode }) {
  const showError = useErrorToast();
  const { enqueue } = useMutationQueue();
  const { execute } = useChangeSessionNotesMutation();
  const [drafts, setDrafts] = useState<Drafts>({});
  const [ledRef, setLedRef] = useState<sessionNotesProvider_session$key | null>(null);
  // Not in the tool: closed, it would miss the stored text and its editor would lose the cursor
  const session = useFragment(
    graphql`
      fragment sessionNotesProvider_session on Session {
        id
        run {
          notes
        }
      }
    `,
    ledRef,
  );
  const newest = useRef<Drafts>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useAnnounceUnsavedInput(Object.keys(drafts).length > 0);

  const replace = useCallback((id: string, draft: NotesDraft | null) => {
    const next = { ...newest.current };
    if (draft) {
      next[id] = draft;
    } else {
      delete next[id];
    }
    newest.current = next;
    setDrafts(next);
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);

    for (const [id, { text, state }] of Object.entries(newest.current)) {
      if (state === 'sent') {
        continue;
      }
      const sent: NotesDraft = { text, state: 'sent' };
      replace(id, sent);
      enqueue(() => execute({ input: { id, notes: text } })).then(
        () => {
          if (newest.current[id] === sent) {
            replace(id, null);
          }
        },
        (error: unknown) => {
          if (newest.current[id] === sent) {
            replace(id, { text, state: 'failed' });
          }
          showError(error);
        },
      );
    }
  }, [enqueue, execute, replace, showError]);

  const write = useCallback(
    (id: string, text: string) => {
      replace(id, { text, state: 'waiting' });
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, saveDelayInMilliseconds);
    },
    [flush, replace],
  );

  const lead = useCallback((session: sessionNotesProvider_session$key) => {
    setLedRef(session);
    return () => setLedRef((current) => (current === session ? null : current));
  }, []);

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

  const actions = useMemo(() => ({ lead, write, flush }), [flush, lead, write]);
  const id = session?.id;
  const notes = session?.run?.notes ?? '';
  const state = useMemo(() => ({ led: id === undefined ? null : { id, notes }, drafts }), [drafts, id, notes]);

  return (
    <SessionNotesActionsContext value={actions}>
      <SessionNotesStateContext value={state}>{children}</SessionNotesStateContext>
    </SessionNotesActionsContext>
  );
}
