import { useEffect, useMemo, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { EntrySection } from '@lorewyrm/plugin-api';

import type { EntryRarity } from '../compendium/entry-rarity';
import { type ListedRow, sectionsOfRows, viewsOfRows } from '../compendium/listed-rows';
import { useLocale } from '../i18n/locale-provider';
import type { useEntrySearchQuery } from './__generated__/useEntrySearchQuery.graphql';

const searchDelay = 200;

const searchQuery = graphql`
  query useEntrySearchQuery(
    $systemId: String!
    $types: [String!]
    $search: String
    $locale: String!
    $campaignId: ID
    $onlyUnlocked: Boolean!
  ) {
    compendiumEntries(
      systemId: $systemId
      types: $types
      search: $search
      locale: $locale
      campaignId: $campaignId
      onlyUnlocked: $onlyUnlocked
      first: 50
    ) {
      nodes {
        id
        type
        typeDefinition
        tags
        view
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

export type FoundEntry = ListedRow & {
  id: string;
  name: string;
  source: string | null;
  rarity: EntryRarity | null;
};

export type EntrySearch = { entries: readonly FoundEntry[]; isLoading: boolean; hasFailed: boolean };

export type SectionedEntrySearch = EntrySearch & { sections: EntrySection<FoundEntry>[] };

// An empty list of types searches every type, null searches nothing
export type EntrySearchScope = { campaignId: string; systemId: string; types: readonly string[] | null };

// Without a campaign administrators search every book
type AnyEntrySearchScope = Omit<EntrySearchScope, 'campaignId'> & { campaignId: string | null };

const noSearch: SectionedEntrySearch = { entries: [], sections: [], isLoading: false, hasFailed: false };

export function useEntrySearch(
  { campaignId, systemId, types }: AnyEntrySearchScope,
  text: string,
): SectionedEntrySearch {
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
        onlyUnlocked: campaignId !== null,
      })
        .toPromise()
        .then(
          (response) => {
            const nodes = response?.compendiumEntries?.nodes ?? [];
            const entries = nodes
              .filter((entry) => !entry.restricted && !entry.removed)
              .map(({ id, type, typeDefinition, tags, view, name, rarity, sources }) => ({
                id,
                type,
                typeDefinition,
                tags,
                view,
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

  const sections = useMemo(() => sectionsOfRows(search.entries, viewsOfRows(search.entries)), [search.entries]);

  return types === null ? noSearch : { ...search, sections };
}
