import { createContext, type ReactNode, useContext } from 'react';

import { type MutationQueue, useMutationQueue } from '../relay/use-mutation-queue';

const EncounterQueueContext = createContext<MutationQueue | null>(null);

// The builder and a side tool next to it change the same combatants, one after the other.
export function EncounterQueueProvider({ children }: { children: ReactNode }) {
  return <EncounterQueueContext value={useMutationQueue()}>{children}</EncounterQueueContext>;
}

export function useEncounterQueue(): MutationQueue {
  const own = useMutationQueue();
  return useContext(EncounterQueueContext) ?? own;
}
