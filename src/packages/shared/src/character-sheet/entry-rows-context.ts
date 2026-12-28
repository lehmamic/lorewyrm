import { createContext, useContext } from 'react';

import type { FeatureOfChoice } from '../features/feature-groups';

const EntryRowsContext = createContext<FeatureOfChoice | null>(null);

// Lists of entries show one row for each entry with all its origins below this provider.
export const EntryRowsProvider = EntryRowsContext.Provider;

export function useEntryRows(): FeatureOfChoice | null {
  return useContext(EntryRowsContext);
}
