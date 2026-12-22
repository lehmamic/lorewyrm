import { useDeferredValue } from 'react';

import {
  type Facets,
  facetsParameter,
  optionalParameter,
  pagedSearchSchema,
  UrlHistory,
  type UrlSchema,
  urlSearchOf,
  useSearchField,
  useUrlState,
} from '../routing/url-state';

export type CompendiumFilterState = {
  type: string | null;
  search: string;
  facets: Facets;
};

export type CompendiumUrlState = CompendiumFilterState & { page: number };

type KnownFilters = {
  readonly types: ReadonlyArray<{ readonly type: string }>;
  readonly facets: ReadonlyArray<{
    readonly key: string;
    readonly values: ReadonlyArray<{ readonly value: string }>;
  }>;
};

export const compendiumFilterSchema: UrlSchema<CompendiumUrlState> = {
  ...pagedSearchSchema,
  type: optionalParameter('type'),
  facets: facetsParameter('f.'),
};

export function knownCompendiumFilters<T extends CompendiumFilterState>(filters: T, known: KnownFilters): T {
  const type = known.types.some((candidate) => candidate.type === filters.type) ? filters.type : null;
  const facets = filters.facets
    .map(({ key, values }) => {
      const options = known.facets.find((facet) => facet.key === key)?.values ?? [];
      return { key, values: values.filter((value) => options.some((option) => option.value === value)) };
    })
    .filter(({ values }) => type !== null && values.length > 0);

  return { ...filters, type, facets };
}

export function compendiumFilterSearch({ type, search, facets }: CompendiumFilterState): string {
  return urlSearchOf(compendiumFilterSchema, { type, search, facets });
}

export function useCompendiumFilters() {
  const [filters, change] = useUrlState(compendiumFilterSchema);
  const [draft, setDraft] = useSearchField(filters.search, change);
  const deferred = useDeferredValue(filters);

  return {
    filters,
    deferred,
    draft,
    setDraft,
    setType: (type: string | null) => change({ type, facets: [] }),
    setFacet: (key: string, value: string | null) =>
      change({
        facets: [...filters.facets.filter((facet) => facet.key !== key), ...(value ? [{ key, values: [value] }] : [])],
      }),
    setPage: (page: number) => change({ page }, { history: UrlHistory.Replace }),
    reset: () => change({ search: '', facets: [] }),
  };
}
