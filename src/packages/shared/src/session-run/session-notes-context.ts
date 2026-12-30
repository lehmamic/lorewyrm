import { createContext, useContext } from 'react';

import type { sessionNotesProvider_session$key } from './__generated__/sessionNotesProvider_session.graphql';

// The object is the version of a draft: a save only settles the very draft it sent
export type NotesDraft = { text: string; state: 'waiting' | 'sent' | 'failed' };

export type SessionNotesActions = {
  lead: (session: sessionNotesProvider_session$key) => () => void;
  write: (sessionId: string, text: string) => void;
  flush: () => void;
};

export type SessionNotesState = {
  led: { id: string; notes: string } | null;
  drafts: Readonly<Record<string, NotesDraft>>;
};

export const SessionNotesActionsContext = createContext<SessionNotesActions | null>(null);
export const SessionNotesStateContext = createContext<SessionNotesState | null>(null);

export function useSessionNotesActions(): SessionNotesActions {
  const actions = useContext(SessionNotesActionsContext);

  if (!actions) {
    throw new Error('useSessionNotesActions needs a SessionNotesProvider');
  }
  return actions;
}

export function useSessionNotesState(): SessionNotesState {
  const state = useContext(SessionNotesStateContext);

  if (!state) {
    throw new Error('useSessionNotesState needs a SessionNotesProvider');
  }
  return state;
}
