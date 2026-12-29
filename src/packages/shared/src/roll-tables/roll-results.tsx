import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

import type { RolledTable } from './rolled-table';

type Results = {
  results: ReadonlyMap<string, RolledTable>;
  keep: (key: string, rolled: RolledTable) => void;
};

const RollResultsContext = createContext<Results | null>(null);

const noResults: ReadonlyMap<string, RolledTable> = new Map();

function useResultStore(scope: string | null): Results {
  const [stored, setStored] = useState({ scope, results: noResults });

  if (stored.scope !== scope) {
    setStored({ scope, results: noResults });
  }

  const keep = useCallback(
    (key: string, rolled: RolledTable) =>
      setStored((current) => ({ ...current, results: new Map(current.results).set(key, rolled) })),
    [],
  );

  return useMemo(() => ({ results: stored.results, keep }), [keep, stored.results]);
}

// Results outlive the views that show them, as opening a linked entry mounts a view anew.
export function RollResultsProvider({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  return <RollResultsContext value={useResultStore(campaignId)}>{children}</RollResultsContext>;
}

export function useRollResult(campaignId: string | null, tableId: string) {
  const shared = useContext(RollResultsContext);
  const own = useResultStore(campaignId);
  const { results, keep } = shared ?? own;
  const key = `${campaignId ?? ''}|${tableId}`;
  const setRolled = useCallback((rolled: RolledTable) => keep(key, rolled), [keep, key]);

  return [results.get(key) ?? null, setRolled] as const;
}
