import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type Report = (entryId: string) => () => void;

// Who wants to know which compendium entries a text links. Null inside what only floats above that text.
export const LinkedEntriesContext = createContext<Report | null>(null);

export function useReportLinkedEntry(entryId: string | null) {
  const report = useContext(LinkedEntriesContext);

  useEffect(() => (entryId === null ? undefined : report?.(entryId)), [entryId, report]);
}

export function useLinkedEntries() {
  const [links, setLinks] = useState<ReadonlyMap<string, number>>(new Map());
  const report = useCallback((entryId: string) => {
    const count = (by: number) =>
      setLinks((current) => new Map(current).set(entryId, (current.get(entryId) ?? 0) + by));
    count(1);
    return () => count(-1);
  }, []);
  const entryIds = useMemo(() => [...links].filter(([, count]) => count > 0).map(([id]) => id), [links]);

  return { entryIds, report };
}
