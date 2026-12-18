import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import type { useEntryNamesQuery } from './__generated__/useEntryNamesQuery.graphql';

export function useEntryNames(ids: readonly string[], campaignId: string): ReadonlyMap<string, string> {
  const { locale } = useLocale();
  const { compendiumEntriesByIds: entries } = useLazyLoadQuery<useEntryNamesQuery>(
    graphql`
      query useEntryNamesQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          id
          name
        }
      }
    `,
    { ids, campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );

  return useMemo(() => new Map(entries.map(({ id, name }) => [id, name])), [entries]);
}
