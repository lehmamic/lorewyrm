import { useCallback } from 'react';
import { useLocation } from 'react-router';

import { useSearchDraft } from './use-search-draft';
import { type ChangeUrlState, UrlHistory } from './use-url-state';

export function useSearchField(search: string, change: ChangeUrlState<{ search: string }>) {
  const { key } = useLocation();

  return useSearchDraft(
    search,
    useCallback((next: string) => change({ search: next }, { history: UrlHistory.Replace }), [change]),
    key,
  );
}
