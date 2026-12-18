import { createContext, useContext } from 'react';

export type CompendiumPeek = {
  campaignId: string | null;
  open: (entryId: string) => void;
};

export const CompendiumPeekContext = createContext<CompendiumPeek | null>(null);

export function useCompendiumPeek(): CompendiumPeek | null {
  return useContext(CompendiumPeekContext);
}
