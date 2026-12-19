import { createContext, useContext, useSyncExternalStore } from 'react';

import type { UpdateStore, UpdateStoreState } from './update-store';

export const UpdateStoreContext = createContext<UpdateStore | null>(null);

export function useUpdateStore(): UpdateStore {
  const store = useContext(UpdateStoreContext);
  if (!store) {
    throw new Error('useUpdateStore must be used inside an UpdateStoreContext');
  }
  return store;
}

export function useUpdateState(): UpdateStoreState {
  const store = useUpdateStore();
  return useSyncExternalStore(store.subscribe, store.snapshot);
}
