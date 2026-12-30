import { useCallback, useEffect, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import type { useTableEntriesQuery } from './__generated__/useTableEntriesQuery.graphql';
import { loadTableEntries } from './load-table-entries';
import { parseRollTable, type TableEntries } from './table-entry';

const query = graphql`
  query useTableEntriesQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
    compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
      id
      replacedIds
      name
      restricted
      rollTable
      rarity {
        level
        name
      }
    }
  }
`;

type Loaded = { of: string; entries: TableEntries | null; hasFailed: boolean };

export function useTableEntries(ids: readonly string[], campaignId: string | null) {
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const [loaded, setLoaded] = useState<Loaded>({ of: '', entries: null, hasFailed: false });
  const [attempt, setAttempt] = useState(0);
  const wanted = JSON.stringify([...new Set(ids)].sort());
  const request = JSON.stringify([wanted, campaignId, locale, attempt]);

  useEffect(() => {
    let isCurrent = true;
    const load = async (chunk: string[]) => {
      const data = await fetchQuery<useTableEntriesQuery>(environment, query, {
        ids: chunk,
        campaignId,
        locale,
      }).toPromise();

      return (data?.compendiumEntriesByIds ?? []).map(({ rollTable, rarity, ...entry }) => ({
        ...entry,
        rarity: rarity ?? null,
        table: parseRollTable(rollTable),
      }));
    };
    loadTableEntries(JSON.parse(wanted) as string[], load).then(
      (entries) => isCurrent && setLoaded({ of: request, entries, hasFailed: false }),
      () => isCurrent && setLoaded({ of: request, entries: null, hasFailed: true }),
    );

    return () => {
      isCurrent = false;
    };
  }, [campaignId, environment, locale, request, wanted]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const isCurrent = loaded.of === request;

  return { entries: isCurrent ? loaded.entries : null, hasFailed: isCurrent && loaded.hasFailed, retry };
}
