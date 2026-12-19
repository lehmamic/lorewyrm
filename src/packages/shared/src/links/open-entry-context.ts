import { createContext, useContext } from 'react';

import type { EntryRef } from './entry-ref';

export const OpenEntryContext = createContext<EntryRef | null>(null);

export function useOpenEntry(): EntryRef | null {
  return useContext(OpenEntryContext);
}
