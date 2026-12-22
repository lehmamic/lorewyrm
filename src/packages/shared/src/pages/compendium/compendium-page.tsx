import { Plural, useLingui } from '@lingui/react/macro';
import { LibraryBig, SearchX } from 'lucide-react';
import { useDeferredValue } from 'react';
import { graphql, useLazyLoadQuery, usePaginationFragment } from 'react-relay';
import { Link, useParams, useSearchParams } from 'react-router';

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
} from '@dm-tool/design-system';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { CompendiumEntryTable } from '../../compendium/compendium-entry-table';
import { type CompendiumFilterState, useCompendiumFilters } from '../../compendium/use-compendium-filters';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import { useSearchDraft } from '../../compendium/use-search-draft';
import { systemSearch, useSelectedSystem } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { isPrintableType } from '../../print/cards/printable-types';
import { PrintLink } from '../../print/print-link';
import { AppPath, booksPath, campaignPath, compendiumPrintPath } from '../../routing/app-path';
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
import { FacetField, FilterBar, ListFooter, ListHeader, ResultArea, SearchField } from './compendium-page.styled';

const pageSize = 50;
const anyValue = '';
const allTypes = 'all';

type Scope = { campaignId: string | null; systemId: string };

function EntryList({
  query,
  campaignId,
  filters,
  onReset,
}: {
  query: compendiumPage_query$key;
  campaignId: string | null;
  filters: CompendiumFilterState;
  onReset: () => void;
}) {
  const { t } = useLingui();
  const [params] = useSearchParams();
  const isAdministrator = useIsAdministrator();
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    compendiumPagePaginationQuery,
    compendiumPage_query$key
  >(
    graphql`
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
        ) @connection(key: "compendiumPage_compendiumEntries") {
          totalCount
          edges {
            node {
              id
              ...compendiumEntryTable_entry
            }
          }
        }
      }
    `,
    query,
  );
  const entries = data.compendiumEntries?.edges?.map((edge) => edge.node) ?? [];
  const shown = entries.length;
  const total = data.compendiumEntries?.totalCount ?? shown;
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
            path={compendiumPrintPath(campaignId, params.toString())}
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
              isAdministrator
                ? t`Try another search or fewer filters.`
                : t`Try another search or fewer filters. Books that are not unlocked in this campaign are not searched.`
            }
            action={<Button onClick={onReset}>{t`Reset the search`}</Button>}
          />
        ) : (
          <EmptyState
            icon={<LibraryBig />}
            title={t`The compendium is empty`}
            description={t`There is no content for this rule system yet.`}
          />
        )
      ) : (
        <CompendiumEntryTable entries={entries} campaignId={campaignId} showType={!filters.type} />
      )}
      {hasNext && (
        <ListFooter>
          <Text color={TextColor.Muted}>{t`${shown} of ${total} entries`}</Text>
          <Button isLoading={isLoadingNext} onClick={() => loadNext(pageSize)}>
            {t`Load more`}
          </Button>
        </ListFooter>
      )}
    </>
  );
}

function EntryResults({
  scope,
  filters,
  onReset,
}: {
  scope: Scope;
  filters: CompendiumFilterState;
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

  return <EntryList query={data} campaignId={scope.campaignId} filters={filters} onReset={onReset} />;
}

function CompendiumBrowser({ scope }: { scope: Scope }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { typePluralLabel } = useEntryTypeLabels();
  const { filters, setSearch, setType, setFacet, reset } = useCompendiumFilters();
  const [draft, setDraft] = useSearchDraft(filters.search, setSearch);
  const deferred = useDeferredValue(filters);
  const { compendiumFilters } = useLazyLoadQuery<compendiumPageFiltersQuery>(
    graphql`
      query compendiumPageFiltersQuery($systemId: String!, $campaignId: ID, $type: String, $locale: String!) {
        compendiumFilters(systemId: $systemId, campaignId: $campaignId, type: $type, locale: $locale) {
          types {
            type
            count
          }
          facets {
            key
            label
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
  const selected = filters.type ?? allTypes;
  const total = compendiumFilters.types.reduce((sum, { count }) => sum + count, 0);

  return (
    <Tabs
      variant={TabsVariant.Underline}
      value={selected}
      onValueChange={(type) => setType(type === allTypes ? null : type)}
    >
      <TabsList isWrapping aria-label={t`Entry types`}>
        <TabsTrigger value={allTypes} count={total}>
          {t`All`}
        </TabsTrigger>
        {compendiumFilters.types.map(({ type, count }) => (
          <TabsTrigger key={type} value={type} count={count}>
            {typePluralLabel(type)}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={selected}>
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
            {filters.type &&
              compendiumFilters.facets.map((facet) => {
                const label = facet.label;

                return (
                  <FacetField key={facet.key}>
                    <Combobox
                      aria-label={label}
                      placeholder={label}
                      searchPlaceholder={t`Search ${label}`}
                      emptyText={t`No value found`}
                      value={filters.facets.find(({ key }) => key === facet.key)?.values[0] ?? null}
                      onValueChange={(value) => setFacet(facet.key, value === anyValue ? null : value)}
                      options={[
                        { value: anyValue, label: t`Any ${label}` },
                        ...facet.values.map((value) => ({
                          value: value.value,
                          label: value.label,
                          description: String(value.count),
                        })),
                      ]}
                    />
                  </FacetField>
                );
              })}
          </FilterBar>
          <PageQueryBoundary>
            <EntryResults scope={scope} filters={deferred} onReset={reset} />
          </PageQueryBoundary>
        </ResultArea>
      </TabsContent>
    </Tabs>
  );
}

function CampaignCompendium({ campaignId }: { campaignId: string }) {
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
    <Page
      title={t`Compendium`}
      description={<Link to={campaignPath(campaignId)}>{campaign.name}</Link>}
      actions={
        <Button asChild iconStart={<LibraryBig aria-hidden />}>
          <Link to={booksPath(campaignId)}>{t`Books`}</Link>
        </Button>
      }
    >
      <CompendiumBrowser scope={{ campaignId, systemId: campaign.ruleSystem.id }} />
    </Page>
  );
}

function FullCompendium() {
  const { t } = useLingui();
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
  const { systemId, selectSystem } = useSelectedSystem(ruleSystems);

  return (
    <Page
      title={t`Compendium`}
      description={t`Everything on the server. Players see only what is unlocked in their campaign.`}
      actions={
        <>
          <RuleSystemSelect
            aria-label={t`Rule system`}
            systems={ruleSystems}
            value={systemId}
            onValueChange={selectSystem}
          />
          <Button asChild iconStart={<LibraryBig aria-hidden />}>
            <Link to={booksPath(null, systemSearch(systemId))}>{t`Books`}</Link>
          </Button>
        </>
      }
    >
      <CompendiumBrowser key={systemId} scope={{ campaignId: null, systemId }} />
    </Page>
  );
}

export function CompendiumPage() {
  const { campaignId = null } = useParams();

  return (
    <PageQueryBoundary key={campaignId}>
      {campaignId ? <CampaignCompendium campaignId={campaignId} /> : <FullCompendium />}
    </PageQueryBoundary>
  );
}
