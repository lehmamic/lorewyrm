import { createContext, useContext, useSyncExternalStore } from 'react';

import type { AgentState, AgentStore } from './agent-store';

export const AgentStoreContext = createContext<AgentStore | null>(null);

export function useAgentStore(): AgentStore {
  const store = useContext(AgentStoreContext);
  if (!store) {
    throw new Error('useAgentStore must be used inside an AgentStoreContext');
  }
  return store;
}

export function useAgentState(): AgentState {
  const store = useAgentStore();
  return useSyncExternalStore(store.subscribe, store.snapshot);
}
