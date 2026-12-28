import { createContext, useContext } from 'react';

const EntryRowsContext = createContext(false);

// Lists of entries show one row for each entry with all its origins below this provider.
export const EntryRowsProvider = EntryRowsContext.Provider;

export function useShowsEntryRows(): boolean {
  return useContext(EntryRowsContext);
}
