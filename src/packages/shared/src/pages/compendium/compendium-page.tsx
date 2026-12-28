import { Plural, useLingui } from '@lingui/react/macro';
import { BookOpen, LibraryBig, SearchX } from 'lucide-react';
import { graphql, useLazyLoadQuery, usePaginationFragment } from 'react-relay';
import { Link, useNavigate, useParams } from 'react-router';

import {
  Button,
  Combobox,
  ControlSize,
  EmptyState,
  SearchInput,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TabsVariant,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { CompendiumEntryTable, type MainFacet } from '../../compendium/compendium-entry-table';
import { EntryTypeIcon } from '../../compendium/entry-type-icon';
import { parseEntryTypeDefinition } from '../../compendium/parse-entry-type-definition';
import {
  type CompendiumFilters,
  compendiumFilterSearch,
  type CompendiumUrlState,
  knownCompendiumFilters,
  useCompendiumFilters,
} from '../../compendium/use-compendium-filters';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import { systemSearch, useSelectedSystem } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { useMeasures } from '../../measures/use-measures';
import { isPrintableType } from '../../print/cards/printable-types';
import { PrintLink } from '../../print/print-link';
import { useRefreshLoadedPages } from '../../relay/use-refresh-loaded-pages';
import { AppPath, booksPath, campaignPath, compendiumPath, compendiumPrintPath } from '../../routing/app-path';
import { useLoadedPages, useSearchField } from '../../routing/url-state';
import { RuleSystemSelect } from '../../rule-systems/rule-system-select';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { compendiumPage_query$key } from './__generated__/compendiumPage_query.graphql';
import type { compendiumPageCampaignQuery } from './__generated__/compendiumPageCampaignQuery.graphql';
import type { compendiumPageFiltersQuery } from './__generated__/compendiumPageFiltersQuery.graphql';
import type { compendiumPageListQuery } from './__generated__/compendiumPageListQuery.graphql';
import type { compendiumPagePaginationQuery } from './__generated__/compendiumPagePaginationQuery.graphql';
import type { compendiumPageSystemsQuery } from './__generated__/compendiumPageSystemsQuery.graphql';
import { CompendiumBooks } from './compendium-books';
import { FacetField, FilterBar, ListFooter, ListHeader, ResultArea, SearchField } from './compendium-page.styled';

const pageSize = 50;
const maximumRequest = 200;
const anyValue = '';
const allTypes = 'all';
// Why: a rule plugin can name an entry type "books", but never one with a slash.
const booksTab = '/books';

type Scope = { campaignId: string | null; systemId: string };

const entryListFragment = graphql`
  fragment compendiumPage_query on Query
  @argumentDefinitions(
    systemId: { type: "String!" }
    campaignId: { type: "ID" }
    types: { type: "[String!]" }
    search: { type: "String" }
    facets: { type: "[CompendiumFacetInput!]" }
    locale: { type: "String!" }
    count: { type: "Int", defaultValue: 50 }
    cursor: { type: "String" }
  )
  @refetchable(queryName: "compendiumPagePaginationQuery") {
    compendiumEntries(
      systemId: $systemId
      campaignId: $campaignId
      types: $types
      search: $search
      facets: $facets
      locale: $locale
      first: $count
      after: $cursor
      hideUnlisted: true
    ) @connection(key: "compendiumPage_compendiumEntries") {
      totalCount
      edges {
        node {
          id
          type
          typeDefinition
          tags
          view
          ...compendiumEntryTable_entry
        }
      }
    }
  }
`;

function EntryList({
  query,
  campaignId,
  mainFacet,
  hasUnlisted,
  filters,
  onPageChange,
  onReset,
}: {
  query: compendiumPage_query$key;
  campaignId: string | null;
  mainFacet: MainFacet | null;
  hasUnlisted: boolean;
  filters: CompendiumUrlState;
  onPageChange: (page: number) => void;
  onReset: () => void;
}) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    compendiumPagePaginationQuery,
    compendiumPage_query$key
  >(entryListFragment, query);
  const entries = data.compendiumEntries?.edges?.map((edge) => edge.node) ?? [];
  const shown = entries.length;
  const total = data.compendiumEntries?.totalCount ?? shown;
  const listSearch = compendiumFilterSearch(filters);
  const loadMore = useLoadedPages({
    listKey: listSearch,
    page: filters.page,
    onPageChange,
    loaded: shown,
    hasNext,
    isLoadingNext,
    loadNext,
    pageSize,
    maximumRequest,
  });
  useRefreshLoadedPages({ fragment: entryListFragment, query, loaded: shown, pageSize, maximumRequest });
  const isFiltered = filters.search !== '' || filters.facets.length > 0;

  return (
    <>
      <ListHeader>
        <Text color={TextColor.Muted} role="status">
          <Plural value={total} one="# entry" other="# entries" />
        </Text>
        {campaignId && shown > 0 && isPrintableType(filters.type) && (
          <PrintLink
            id="compendium.print.list"
            label={t`Print cards`}
            path={compendiumPrintPath(campaignId, listSearch)}
            size={ControlSize.Small}
          />
        )}
      </ListHeader>
      {shown === 0 ? (
        isFiltered ? (
          <EmptyState
            icon={<SearchX />}
            title={t`No entries found`}
            description={
              isAdministrator && campaignId === null
                ? t`Try another search or fewer filters.`
                : campaignId === null
                  ? t`Try another search or fewer filters. Without a campaign only the free rules are searched.`
                  : t`Try another search or fewer filters. Books that are not unlocked in this campaign are not searched.`
            }
            action={<Button onClick={onReset}>{t`Reset the search`}</Button>}
          />
        ) : hasUnlisted ? (
          <EmptyState
            icon={<LibraryBig />}
            title={t`These entries are not listed`}
            description={t`They appear when you search by name or choose a filter.`}
          />
        ) : (
          <EmptyState
            icon={<LibraryBig />}
            title={t`The compendium is empty`}
            description={t`There is no content for this rule system yet.`}
          />
        )
      ) : (
        <CompendiumEntryTable
          entries={entries}
          campaignId={campaignId}
          showType={!filters.type}
          mainFacet={mainFacet}
        />
      )}
      {hasNext && (
        <ListFooter>
          <Text color={TextColor.Muted}>{t`${shown} of ${total} entries`}</Text>
          <Button isLoading={isLoadingNext} onClick={loadMore}>
            {t`Load more`}
          </Button>
        </ListFooter>
      )}
    </>
  );
}

function EntryResults({
  scope,
  mainFacet,
  hasUnlisted,
  filters,
  onPageChange,
  onReset,
}: {
  scope: Scope;
  mainFacet: MainFacet | null;
  hasUnlisted: boolean;
  filters: CompendiumUrlState;
  onPageChange: (page: number) => void;
  onReset: () => void;
}) {
  const { locale } = useLocale();
  const data = useLazyLoadQuery<compendiumPageListQuery>(
    graphql`
      query compendiumPageListQuery(
        $systemId: String!
        $campaignId: ID
        $types: [String!]
        $search: String
        $facets: [CompendiumFacetInput!]
        $locale: String!
      ) {
        ...compendiumPage_query
          @arguments(
            systemId: $systemId
            campaignId: $campaignId
            types: $types
            search: $search
            facets: $facets
            locale: $locale
          )
      }
    `,
    {
      ...scope,
      types: filters.type ? [filters.type] : null,
      search: filters.search || null,
      facets: filters.facets.length > 0 ? filters.facets : null,
      locale,
    },
    { fetchPolicy: 'store-or-network' },
  );

  return (
    <EntryList
      query={data}
      campaignId={scope.campaignId}
      mainFacet={mainFacet}
      hasUnlisted={hasUnlisted}
      filters={filters}
      onPageChange={onPageChange}
      onReset={onReset}
    />
  );
}

type CompendiumFilterValues = compendiumPageFiltersQuery['response']['compendiumFilters'];

function CompendiumEntries({
  scope,
  available,
  urlFilters,
}: {
  scope: Scope;
  available: CompendiumFilterValues;
  urlFilters: CompendiumFilters;
}) {
  const { t } = useLingui();
  const measures = useMeasures();
  const { filters, deferred, change, setFacet, setPage, reset } = urlFilters;
  const [draft, setDraft] = useSearchField(filters.search, change);
  const shown = knownCompendiumFilters(deferred, available);
  const hasType = available.types.some(({ type }) => type === filters.type);
  const mainFacet = shown.type ? (available.facets.find(({ isMain }) => isMain) ?? null) : null;
  const hasUnlisted = available.types.some(
    ({ type, count, listedCount }) => (!shown.type || type === shown.type) && count > listedCount,
  );

  return (
    <ResultArea aria-busy={deferred !== filters}>
      <FilterBar>
        <SearchField>
          <SearchInput
            value={draft}
            onValueChange={setDraft}
            placeholder={t`Search by name`}
            aria-label={t`Search the compendium`}
            clearLabel={t`Clear the search`}
          />
        </SearchField>
        {hasType &&
          available.facets.map((facet) => {
            const label = facet.label;
            const value = filters.facets.find(({ key }) => key === facet.key)?.values[0];

            return (
              <FacetField key={facet.key}>
                <Combobox
                  aria-label={label}
                  placeholder={label}
                  searchPlaceholder={t`Search ${label}`}
                  emptyText={t`No value found`}
                  value={facet.values.some((option) => option.value === value) ? (value ?? null) : null}
                  onValueChange={(next) => setFacet(facet.key, next === anyValue ? null : next)}
                  options={[
                    { value: anyValue, label: t`Any ${label}` },
                    ...facet.values.map((option) => ({
                      value: option.value,
                      label: measures.text(option.label),
                      description: String(option.count),
                    })),
                  ]}
                />
              </FacetField>
            );
          })}
      </FilterBar>
      <PageQueryBoundary>
        <EntryResults
          scope={scope}
          mainFacet={mainFacet}
          hasUnlisted={hasUnlisted}
          filters={shown}
          onPageChange={setPage}
          onReset={reset}
        />
      </PageQueryBoundary>
    </ResultArea>
  );
}

function CompendiumBrowser({
  scope,
  linkSystemId,
  showsBooks,
}: {
  scope: Scope;
  linkSystemId: string | null;
  showsBooks: boolean;
}) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { locale } = useLocale();
  const { typePluralLabel } = useEntryTypeLabels();
  const urlFilters = useCompendiumFilters();
  const { filters, deferred, setType } = urlFilters;
  const { compendiumFilters } = useLazyLoadQuery<compendiumPageFiltersQuery>(
    graphql`
      query compendiumPageFiltersQuery($systemId: String!, $campaignId: ID, $type: String, $locale: String!) {
        compendiumFilters(systemId: $systemId, campaignId: $campaignId, type: $type, locale: $locale) {
          types {
            type
            count
            listedCount
            typeDefinition
          }
          facets {
            key
            label
            isMain
            values {
              value
              label
              count
            }
          }
        }
      }
    `,
    { ...scope, type: deferred.type, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const type = compendiumFilters.types.find((candidate) => candidate.type === filters.type)?.type ?? null;
  const selected = showsBooks ? booksTab : (type ?? allTypes);
  const total = compendiumFilters.types.reduce((sum, { listedCount }) => sum + listedCount, 0);
  const selectTab = (next: string) => {
    if (next === booksTab) {
      void navigate(booksPath(scope.campaignId, systemSearch(linkSystemId)));
      return;
    }
    const nextType = next === allTypes ? null : next;
    if (showsBooks) {
      void navigate(compendiumPath(scope.campaignId, systemSearch(linkSystemId, { type: nextType })));
    } else {
      setType(nextType);
    }
  };

  return (
    <Tabs variant={TabsVariant.Underline} activationMode="manual" value={selected} onValueChange={selectTab}>
      <TabsList isWrapping aria-label={t`Entry types`}>
        <TabsTrigger value={allTypes} count={total}>
          {t`All`}
        </TabsTrigger>
        <TabsTrigger value={booksTab} icon={<BookOpen aria-hidden />}>
          {t`Books`}
        </TabsTrigger>
        {compendiumFilters.types.map(({ type, listedCount, typeDefinition }) => {
          const definition = parseEntryTypeDefinition(typeDefinition);

          return (
            <TabsTrigger key={type} value={type} count={listedCount}>
              <EntryTypeIcon type={type} definition={definition} />
              {typePluralLabel(type, definition)}
            </TabsTrigger>
          );
        })}
      </TabsList>
      <TabsContent value={selected}>
        {showsBooks ? (
          <ResultArea>
            <PageQueryBoundary>
              <CompendiumBooks campaignId={scope.campaignId} systemId={scope.systemId} />
            </PageQueryBoundary>
          </ResultArea>
        ) : (
          <CompendiumEntries scope={scope} available={compendiumFilters} urlFilters={urlFilters} />
        )}
      </TabsContent>
    </Tabs>
  );
}

function CampaignCompendium({ campaignId, showsBooks }: { campaignId: string; showsBooks: boolean }) {
  const { t } = useLingui();
  const data = useLazyLoadQuery<compendiumPageCampaignQuery>(
    graphql`
      query compendiumPageCampaignQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          ruleSystem {
            id
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'store-or-network' },
  );
  const campaign = data.campaign;

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  return (
    <Page title={t`Compendium`} description={<Link to={campaignPath(campaignId)}>{campaign.name}</Link>}>
      <CompendiumBrowser
        scope={{ campaignId, systemId: campaign.ruleSystem.id }}
        linkSystemId={null}
        showsBooks={showsBooks}
      />
    </Page>
  );
}

function FullCompendium({ showsBooks }: { showsBooks: boolean }) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const { ruleSystems } = useLazyLoadQuery<compendiumPageSystemsQuery>(
    graphql`
      query compendiumPageSystemsQuery {
        ruleSystems {
          id
          name
          status
          officialSettings
        }
      }
    `,
    {},
    { fetchPolicy: 'store-or-network' },
  );
  const { systemId, selectSystem, linkSystemId } = useSelectedSystem(ruleSystems);

  return (
    <Page
      title={t`Compendium`}
      description={
        isAdministrator
          ? t`Everything on the server. Players see only what is unlocked in their campaign.`
          : t`The free rules of every rule system. You find the content of books in the campaigns that unlock them.`
      }
      actions={
        <RuleSystemSelect
          aria-label={t`Rule system`}
          systems={ruleSystems}
          value={systemId}
          onValueChange={selectSystem}
        />
      }
    >
      <CompendiumBrowser
        key={systemId}
        scope={{ campaignId: null, systemId }}
        linkSystemId={linkSystemId}
        showsBooks={showsBooks}
      />
    </Page>
  );
}

export function CompendiumPage({ showsBooks = false }: { showsBooks?: boolean }) {
  const { campaignId = null } = useParams();

  return (
    <PageQueryBoundary key={campaignId}>
      {campaignId ? (
        <CampaignCompendium campaignId={campaignId} showsBooks={showsBooks} />
      ) : (
        <FullCompendium showsBooks={showsBooks} />
      )}
    </PageQueryBoundary>
  );
}
