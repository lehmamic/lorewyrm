import { createContext, useContext } from 'react';

import type { EntryRef } from './entry-ref';

export type EntryPeek = { open: (reference: EntryRef) => void; close: () => void };

export const EntryPeekContext = createContext<EntryPeek | null>(null);

export function useEntryPeek(): EntryPeek | null {
  return useContext(EntryPeekContext);
}
