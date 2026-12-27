import { createContext, useContext } from 'react';

const QuietLinksContext = createContext(false);

export const QuietLinksProvider = QuietLinksContext.Provider;

export function useHasQuietLinks(): boolean {
  return useContext(QuietLinksContext);
}
