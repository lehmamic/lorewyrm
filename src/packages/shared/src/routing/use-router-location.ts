import { useCallback, useContext } from 'react';
import { type Location, UNSAFE_DataRouterContext } from 'react-router';

export function useRouterLocation(): () => Location | undefined {
  // Why: the location of a render lags behind the router while a navigation is pending.
  const router = useContext(UNSAFE_DataRouterContext)?.router;

  return useCallback(() => router?.state.location, [router]);
}
