import { createContext, useContext } from 'react';

import type { NpcVitalsStore } from '../npcs/use-npc-vitals';

const NpcVitalsContext = createContext<NpcVitalsStore | null>(null);

export const NpcVitalsProvider = NpcVitalsContext.Provider;

export function useNpcVitalsContext(): NpcVitalsStore | null {
  return useContext(NpcVitalsContext);
}
