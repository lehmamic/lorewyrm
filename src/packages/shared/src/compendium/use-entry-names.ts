import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import type { useEntryNamesQuery } from './__generated__/useEntryNamesQuery.graphql';
import type { EntryRarity } from './entry-rarity';

export type EntryLabel = { readonly name: string; readonly rarity?: EntryRarity | null };

export function useEntryNames(ids: readonly string[], campaignId: string): ReadonlyMap<string, EntryLabel> {
  const { locale } = useLocale();
  const { compendiumEntriesByIds: entries } = useLazyLoadQuery<useEntryNamesQuery>(
    graphql`
      query useEntryNamesQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          id
          name
          rarity {
            level
            name
          }
        }
      }
    `,
    { ids, campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );

  return useMemo(() => new Map(entries.map((entry) => [entry.id, entry])), [entries]);
}
