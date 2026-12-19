import { createContext, useContext } from 'react';

import type { EntryRef } from './entry-ref';

export type PeekOptions = { keepsFocus?: boolean };

export type EntryPeek = { open: (reference: EntryRef, options?: PeekOptions) => void; close: () => void };

export const EntryPeekContext = createContext<EntryPeek | null>(null);

export function useEntryPeek(): EntryPeek | null {
  return useContext(EntryPeekContext);
}
