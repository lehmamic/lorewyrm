import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export type CompendiumFilterState = {
  type: string | null;
  search: string;
  facets: ReadonlyArray<{ key: string; values: string[] }>;
};

const typeParam = 'type';
const searchParam = 'q';
const facetPrefix = 'f.';

export function readCompendiumFilters(params: URLSearchParams): CompendiumFilterState {
  const type = params.get(typeParam);
  const facets = type
    ? [...new Set(params.keys())]
        .filter((key) => key.startsWith(facetPrefix) && params.get(key))
        .map((key) => ({ key: key.slice(facetPrefix.length), values: params.getAll(key).filter(Boolean) }))
    : [];

  return { type, search: params.get(searchParam) ?? '', facets };
}

export function useCompendiumFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readCompendiumFilters(params), [params]);

  const change = useCallback(
    (update: (next: URLSearchParams) => void) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          update(next);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const set = (next: URLSearchParams, key: string, value: string | null) =>
    value ? next.set(key, value) : next.delete(key);

  return {
    filters,
    setSearch: useCallback((search: string) => change((next) => set(next, searchParam, search)), [change]),
    setType: (type: string | null) =>
      change((next) => {
        for (const key of [...next.keys()].filter((name) => name.startsWith(facetPrefix))) {
          next.delete(key);
        }
        set(next, typeParam, type);
      }),
    setFacet: (key: string, value: string | null) => change((next) => set(next, `${facetPrefix}${key}`, value)),
    reset: () =>
      change((next) => {
        for (const key of [...next.keys()].filter((name) => name === searchParam || name.startsWith(facetPrefix))) {
          next.delete(key);
        }
      }),
  };
}
