import { createContext, useContext } from 'react';

import type { PeekOptions } from '../links/entry-peek-context';

export type CompendiumPeek = {
  campaignId: string | null;
  open: (entryId: string, options?: PeekOptions) => void;
};

export const CompendiumPeekContext = createContext<CompendiumPeek | null>(null);

export function useCompendiumPeek(): CompendiumPeek | null {
  return useContext(CompendiumPeekContext);
}
