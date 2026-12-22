import { createContext, useContext } from 'react';

export type Refresh = {
  refresh: () => void;
  isRefreshing: boolean;
  isOnline: boolean;
};

export const RefreshContext = createContext<Refresh | null>(null);

export function useRefresh(): Refresh {
  const refresh = useContext(RefreshContext);
  if (!refresh) {
    throw new Error('useRefresh must be used inside a RefreshProvider.');
  }
  return refresh;
}
