import { createContext, useContext } from 'react';

// Whoever may change cost and time of crafting work. Without a campaign that is everybody who plays the character.
const CraftingTermsContext = createContext(true);

export const CraftingTermsProvider = CraftingTermsContext.Provider;

export function useMayChangeTerms(): boolean {
  return useContext(CraftingTermsContext);
}
