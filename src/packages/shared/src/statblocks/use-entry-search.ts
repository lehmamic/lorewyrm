import { useEffect, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { EntryRarity } from '../compendium/entry-rarity';
import { useLocale } from '../i18n/locale-provider';
import type { useEntrySearchQuery } from './__generated__/useEntrySearchQuery.graphql';

const searchDelay = 200;

const searchQuery = graphql`
  query useEntrySearchQuery($systemId: String!, $types: [String!], $search: String, $locale: String!, $campaignId: ID) {
    compendiumEntries(
      systemId: $systemId
      types: $types
      search: $search
      locale: $locale
      campaignId: $campaignId
      onlyUnlocked: true
      first: 50
    ) {
      nodes {
        id
        name
        rarity {
          level
          name
        }
        restricted
        removed
        sources {
          source
        }
      }
    }
  }
`;

export type FoundEntry = { id: string; name: string; source: string | null; rarity: EntryRarity | null };

export type EntrySearch = { entries: readonly FoundEntry[]; isLoading: boolean; hasFailed: boolean };

// An empty list of types searches every type, null searches nothing
export type EntrySearchScope = { campaignId: string; systemId: string; types: readonly string[] | null };

const noSearch: EntrySearch = { entries: [], isLoading: false, hasFailed: false };

export function useEntrySearch({ campaignId, systemId, types }: EntrySearchScope, text: string): EntrySearch {
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const [search, setSearch] = useState<EntrySearch>({ entries: [], isLoading: true, hasFailed: false });

  useEffect(() => {
    if (types === null) {
      return;
    }

    let active = true;
    setSearch((current) => ({ ...current, isLoading: true }));
    const timer = setTimeout(() => {
      fetchQuery<useEntrySearchQuery>(environment, searchQuery, {
        systemId,
        types,
        search: text.trim() || null,
        locale,
        campaignId,
      })
        .toPromise()
        .then(
          (response) => {
            const nodes = response?.compendiumEntries?.nodes ?? [];
            const entries = nodes
              .filter((entry) => !entry.restricted && !entry.removed)
              .map(({ id, name, rarity, sources }) => ({
                id,
                name,
                source: sources[0]?.source ?? null,
                rarity: rarity ?? null,
              }));
            if (active) {
              setSearch({ entries, isLoading: false, hasFailed: false });
            }
          },
          () => active && setSearch({ entries: [], isLoading: false, hasFailed: true }),
        );
    }, searchDelay);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [campaignId, environment, locale, systemId, text, types]);

  return types === null ? noSearch : search;
}
