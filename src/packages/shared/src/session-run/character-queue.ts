import { createContext, useContext } from 'react';

import type { MutationQueue } from '../relay/use-mutation-queue';

const CharacterQueueContext = createContext<MutationQueue | null>(null);

export const CharacterQueueProvider = CharacterQueueContext.Provider;

export function useCharacterQueue(): MutationQueue | null {
  return useContext(CharacterQueueContext);
}
