import { useEffect, useMemo, useState } from 'react';

import { type EntryFilter, type EntrySection, matchesFilter, type PluginPack } from '@lorewyrm/plugin-api';

import { useSortEntries } from '../../compendium/use-sort-entries';
import type { RuleEntries } from './create-rule-entries';
import { useRuleEntries } from './rule-entries-context';
import type { RuleEntry } from './rule-entry';

export const OfferStatus = {
  Loading: 'loading' as OfferStatus,
  Failed: 'failed' as OfferStatus,
  Ready: 'ready' as OfferStatus,
};
export type OfferStatus = 'loading' | 'failed' | 'ready';

export type OfferedEntries = {
  status: OfferStatus;
  // In the order of the sections.
  items: RuleEntry[];
  sections: EntrySection<RuleEntry>[];
  retry: () => void;
};

type Result = { entries: RuleEntries; key: string; items: RuleEntry[] | null };

export function useOfferedEntries(pack: PluginPack, filter: EntryFilter | undefined): OfferedEntries {
  const entries = useRuleEntries();
  const sortEntries = useSortEntries(pack.entryViews);
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { exceptIds, ...searched } = filter ?? {};
  const key = filter ? JSON.stringify(searched) : null;

  useEffect(() => {
    if (!entries || key === null) {
      return;
    }
    let active = true;
    entries.search(JSON.parse(key) as EntryFilter).then(
      (items) => active && setResult({ entries, key, items }),
      () => active && setResult({ entries, key, items: null }),
    );
    return () => {
      active = false;
    };
  }, [attempt, entries, key]);

  const isCurrent = result?.entries === entries && result.key === key;
  const found = isCurrent ? result.items : undefined;

  const offered = useMemo(
    () =>
      key === null
        ? []
        : entries
          ? (found ?? [])
          : pack.entries
              .filter((entry) => matchesFilter(entry, JSON.parse(key) as EntryFilter))
              .map((entry) => ({ entry, isOpen: true, isInCompendium: false })),
    [entries, found, key, pack],
  );
  const listKey = JSON.stringify([filter?.types, exceptIds]);
  const sections = useMemo(() => {
    const [types, except] = JSON.parse(listKey) as [string[] | null, string[] | null];
    return sortEntries(
      offered.filter(({ entry }) => !except?.includes(entry.id)),
      ({ entry }) => entry,
      types ?? undefined,
    );
  }, [listKey, offered, sortEntries]);

  const status =
    !entries || key === null || found ? OfferStatus.Ready : found === null ? OfferStatus.Failed : OfferStatus.Loading;

  const retry = () => {
    setResult(null);
    setAttempt((current) => current + 1);
  };

  return { status, items: sections.flatMap((section) => section.items), sections, retry };
}
