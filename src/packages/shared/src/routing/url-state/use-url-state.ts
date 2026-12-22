import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useRouterLocation } from '../use-router-location';
import { changeUrlState, readUrlState, type UrlSchema } from './url-schema';

export const UrlHistory = {
  Push: 'push' as UrlHistory,
  Replace: 'replace' as UrlHistory,
};
export type UrlHistory = 'push' | 'replace';

export type ChangeUrlState<T> = (changes: Partial<T>, options?: { history?: UrlHistory }) => void;

export function useChangeSearchParams() {
  const readLocation = useRouterLocation();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return useCallback(
    (update: (current: URLSearchParams) => URLSearchParams, history: UrlHistory, state?: unknown) => {
      const location = readLocation();
      if (location?.pathname !== pathname) {
        return;
      }
      const current = new URLSearchParams(location.search);
      const search = update(current).toString();
      if (search !== current.toString()) {
        void navigate({ pathname, search, hash: location.hash }, { replace: history === UrlHistory.Replace, state });
      }
    },
    [navigate, pathname, readLocation],
  );
}

export function useUrlState<T extends object>(schema: UrlSchema<T>): readonly [T, ChangeUrlState<T>] {
  const { search } = useLocation();
  const changeSearchParams = useChangeSearchParams();
  const values = useMemo(() => readUrlState(schema, new URLSearchParams(search)), [schema, search]);
  const change = useCallback<ChangeUrlState<T>>(
    (changes, { history = UrlHistory.Push } = {}) =>
      changeSearchParams((current) => changeUrlState(schema, current, changes), history),
    [changeSearchParams, schema],
  );

  return [values, change];
}
