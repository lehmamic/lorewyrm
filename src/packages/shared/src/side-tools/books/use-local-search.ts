import { useCallback, useState } from 'react';

import type { ChangeUrlState, PagedSearch } from '../../routing/url-state';

export function useLocalSearch(): readonly [PagedSearch, ChangeUrlState<PagedSearch>] {
  const [state, setState] = useState<PagedSearch>({ search: '', page: 1 });
  const change = useCallback<ChangeUrlState<PagedSearch>>(
    (changes) => setState((current) => ({ ...current, page: 1, ...changes })),
    [],
  );

  return [state, change];
}
