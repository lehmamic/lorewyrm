import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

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
    $onlyRollTables: Boolean!
    $cursor: String
  ) {
    compendiumEntries(
      systemId: $systemId
      types: $types
      search: $search
      locale: $locale
      campaignId: $campaignId
      onlyUnlocked: $onlyUnlocked
      onlyRollTables: $onlyRollTables
      first: 50
      after: $cursor
    ) {
      totalCount
      pageInfo {
        endCursor
        hasNextPage
      }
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

export const NextPageState = {
  Ready: 'ready' as const,
  Loading: 'loading' as const,
  Failed: 'failed' as const,
  Retrying: 'retrying' as const,
};
export type NextPageState = 'ready' | 'loading' | 'failed' | 'retrying';

export type NextPage = { cursor: string; state: NextPageState; load: () => void };

export type EntrySearch = {
  entries: readonly FoundEntry[];
  sections: EntrySection<FoundEntry>[];
  // Every match, also those of pages that are not loaded yet
  total: number;
  isLoading: boolean;
  hasFailed: boolean;
  next: NextPage | null;
};

// An empty list of types searches every type, null searches nothing
export type EntrySearchScope = { campaignId: string; systemId: string; types: readonly string[] | null };

// Without a campaign administrators search every book
type AnyEntrySearchScope = Omit<EntrySearchScope, 'campaignId'> & {
  campaignId: string | null;
  onlyRollTables?: boolean;
};

type SearchVariables = Omit<useEntrySearchQuery['variables'], 'cursor'>;

type EntryPage = { entries: readonly FoundEntry[]; total: number; cursor: string | null };

type LoadedSearch = EntryPage & {
  variables: SearchVariables | null;
  isLoading: boolean;
  hasFailed: boolean;
  nextState: NextPageState;
};

const nothingLoaded: LoadedSearch = {
  entries: [],
  total: 0,
  cursor: null,
  variables: null,
  isLoading: true,
  hasFailed: false,
  nextState: NextPageState.Ready,
};

const noSearch: EntrySearch = {
  entries: [],
  sections: [],
  total: 0,
  isLoading: false,
  hasFailed: false,
  next: null,
};

async function loadPage(
  environment: IEnvironment,
  variables: SearchVariables,
  cursor: string | null,
): Promise<EntryPage> {
  const response = await fetchQuery<useEntrySearchQuery>(environment, searchQuery, {
    ...variables,
    cursor,
  }).toPromise();
  const nodes = response?.compendiumEntries?.nodes ?? [];
  const pageInfo = response?.compendiumEntries?.pageInfo;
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

  return {
    entries,
    total: response?.compendiumEntries?.totalCount ?? entries.length,
    cursor: pageInfo?.hasNextPage ? (pageInfo.endCursor ?? null) : null,
  };
}

function sectionsOf(entries: readonly FoundEntry[], types: readonly string[] | null): EntrySection<FoundEntry>[] {
  // Why: the server sorts the entries of all types by name only, so groups would tear.
  const isFlat = types?.length === 0 && entries.length > 0;

  return isFlat ? [{ kind: 'all', items: [...entries] }] : sectionsOfRows(entries, viewsOfRows(entries));
}

function withPage(search: LoadedSearch, page: EntryPage): LoadedSearch {
  const known = new Set(search.entries.map(({ id }) => id));

  return {
    ...search,
    ...page,
    // Why: an entry imported meanwhile moves the others, so that one can come twice.
    entries: [...search.entries, ...page.entries.filter(({ id }) => !known.has(id))],
    nextState: NextPageState.Ready,
  };
}

export function useEntrySearch(
  { campaignId, systemId, types, onlyRollTables = false }: AnyEntrySearchScope,
  text: string,
): EntrySearch {
  const environment = useRelayEnvironment();
  const { locale } = useLocale();
  const [search, setSearch] = useState(nothingLoaded);
  const loadingPage = useRef<Pick<LoadedSearch, 'variables' | 'cursor'> | null>(null);

  useEffect(() => {
    if (types === null) {
      return;
    }

    let active = true;
    const variables: SearchVariables = {
      systemId,
      types,
      search: text.trim() || null,
      locale,
      campaignId,
      onlyUnlocked: campaignId !== null,
      onlyRollTables,
    };
    setSearch((current) => ({ ...current, isLoading: true }));
    const timer = setTimeout(() => {
      loadPage(environment, variables, null).then(
        (page) => {
          if (active) {
            setSearch({ ...nothingLoaded, ...page, variables, isLoading: false });
          }
        },
        () => active && setSearch({ ...nothingLoaded, isLoading: false, hasFailed: true }),
      );
    }, searchDelay);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [campaignId, environment, locale, onlyRollTables, systemId, text, types]);

  const sections = useMemo(() => sectionsOf(search.entries, types), [search.entries, types]);

  if (types === null) {
    return noSearch;
  }

  const { entries, total, cursor, variables, isLoading, hasFailed, nextState } = search;

  const isLoadingPage = () => loadingPage.current?.variables === variables && loadingPage.current.cursor === cursor;

  const loadNext = () => {
    if (!variables || cursor === null || isLoadingPage()) {
      return;
    }

    const update = (change: (current: LoadedSearch) => LoadedSearch) =>
      setSearch((current) =>
        current.variables === variables && current.cursor === cursor ? change(current) : current,
      );

    const page = { variables, cursor };
    loadingPage.current = page;
    update((current) => ({
      ...current,
      nextState: current.nextState === NextPageState.Failed ? NextPageState.Retrying : NextPageState.Loading,
    }));
    loadPage(environment, variables, cursor).then(
      (loaded) => update((current) => withPage(current, loaded)),
      () => {
        if (loadingPage.current === page) {
          loadingPage.current = null;
        }
        update((current) => ({ ...current, nextState: NextPageState.Failed }));
      },
    );
  };

  return {
    entries,
    sections,
    total,
    isLoading,
    hasFailed,
    next: isLoading || cursor === null ? null : { cursor, state: nextState, load: loadNext },
  };
}
