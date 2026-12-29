import { useCallback, useEffect, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import type { useLoadedEntryNamesQuery } from './__generated__/useLoadedEntryNamesQuery.graphql';
import { byEntryId, type IdentifiedEntry } from './by-entry-id';
import type { EntryLabel } from './use-entry-names';

const query = graphql`
  query useLoadedEntryNamesQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
    compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
      id
      replacedIds
      name
      rarity {
        level
        name
      }
      sources {
        source
      }
    }
  }
`;

type NamedEntry = EntryLabel & IdentifiedEntry;

export function useLoadedEntryNames(ids: readonly string[], campaignId: string) {
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const [names, setNames] = useState<ReadonlyMap<string, EntryLabel>>(new Map());
  const remember = useCallback(
    (entries: readonly NamedEntry[]) =>
      setNames((current) => new Map([...current, ...byEntryId(entries, (entry) => entry)])),
    [],
  );
  const missing = JSON.stringify([...new Set(ids)].filter((id) => !names.has(id)).sort());

  useEffect(() => {
    const missingIds = JSON.parse(missing) as string[];

    if (missingIds.length === 0) {
      return;
    }
    const subscription = fetchQuery<useLoadedEntryNamesQuery>(environment, query, {
      ids: missingIds,
      campaignId,
      locale,
    }).subscribe({
      next: ({ compendiumEntriesByIds: entries }) =>
        entries.length > 0 &&
        remember(entries.map((entry) => ({ ...entry, source: entry.sources?.[0]?.source ?? null }))),
      error: () => undefined,
    });

    return () => subscription.unsubscribe();
  }, [campaignId, environment, locale, missing, remember]);

  return { names, remember };
}
