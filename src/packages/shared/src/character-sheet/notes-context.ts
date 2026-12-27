import { createContext, type RefObject, useContext } from 'react';

import type { TextDrafts } from '../details/use-text-drafts';

// null while nothing can be opened, as on a printed page
const NotesEditingContext = createContext<TextDrafts | null>(null);

export const NotesEditingProvider = NotesEditingContext.Provider;

export function useNotesEditing(): TextDrafts | null {
  return useContext(NotesEditingContext);
}

// Set where a heading names a note and holds its pencil
export type NoteHeading = { name: string; pencil: RefObject<HTMLSpanElement | null> };

const NoteHeadingContext = createContext<NoteHeading | null>(null);

export const NoteHeadingProvider = NoteHeadingContext.Provider;

export function useNoteHeading(): NoteHeading | null {
  return useContext(NoteHeadingContext);
}
