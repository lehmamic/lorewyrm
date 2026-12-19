import { useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useParams, useSearchParams } from 'react-router';

import { Spinner } from '@dm-tool/design-system';

import { type CompendiumFilterState, readCompendiumFilters } from '../../compendium/use-compendium-filters';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import type { Locale } from '../../i18n/locale';
import { useLocale } from '../../i18n/locale-provider';
import { PrintEntryCards } from '../../print/cards/print-entry-cards';
import { isPrintableType } from '../../print/cards/printable-types';
import { maximumCards, TooManyCards } from '../../print/cards/too-many-cards';
import { PrintLayout, printLocaleParameter } from '../../print/print-layout';
import { PrintMessage } from '../../print/print-message';
import { AppPath, campaignCompendiumPath, compendiumEntryPath } from '../../routing/app-path';
import { RulesLoadError } from '../../rule-engine/rules-load-error';
import { useRulePack, useRulePackFailure } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageRoot } from '../page.styled';
import type { printCompendiumPageCampaignQuery } from './__generated__/printCompendiumPageCampaignQuery.graphql';
import type { printCompendiumPageCardsQuery } from './__generated__/printCompendiumPageCardsQuery.graphql';
import type { printCompendiumPageListQuery } from './__generated__/printCompendiumPageListQuery.graphql';

type CardsProps = { campaignId: string; ids: readonly string[]; title: string | null };
type FilteredCardsProps = {
  campaignId: string;
  systemId: string;
  filters: CompendiumFilterState;
  listLocale: Locale;
};

function Cards({ campaignId, ids, title }: CardsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { campaign, compendiumEntriesByIds } = useLazyLoadQuery<printCompendiumPageCardsQuery>(
    graphql`
      query printCompendiumPageCardsQuery($ids: [String!]!, $campaignId: ID!, $locale: String!) {
        campaign(id: $campaignId) {
          id
          rulePlugin {
            ...useRulePack_plugin
          }
        }
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          ...printEntryCards_entries
        }
      }
    `,
    { ids, campaignId, locale },
    { fetchPolicy: 'network-only' },
  );
  const pack = useRulePack(campaign?.rulePlugin);
  const { hasFailed, retry } = useRulePackFailure(campaign?.rulePlugin);
  const [first] = compendiumEntriesByIds;

  if (!first) {
    return <ResourceNotFound backTo={campaignCompendiumPath(campaignId)} backLabel={t`Back to the compendium`} />;
  }
  if (hasFailed || (campaign?.rulePlugin && pack === null)) {
    return (
      <PageRoot>
        <RulesLoadError onRetry={retry} />
      </PageRoot>
    );
  }
  if (pack === undefined) {
    return <Spinner label={t`Loading the rule system`} />;
  }
  return (
    <PrintEntryCards
      entries={compendiumEntriesByIds}
      title={title ?? first.name}
      requestedCount={ids.length}
      attribution={pack?.attribution}
    />
  );
}

function FilteredCards({ campaignId, systemId, filters, listLocale }: FilteredCardsProps) {
  const { t } = useLingui();
  const { typePluralLabel } = useEntryTypeLabels();
  const { type, search, facets } = filters;
  const { compendiumEntries } = useLazyLoadQuery<printCompendiumPageListQuery>(
    graphql`
      query printCompendiumPageListQuery(
        $systemId: String!
        $campaignId: ID!
        $types: [String!]
        $search: String
        $facets: [CompendiumFacetInput!]
        $count: Int!
        $locale: String!
      ) {
        compendiumEntries(
          systemId: $systemId
          campaignId: $campaignId
          types: $types
          search: $search
          facets: $facets
          first: $count
          locale: $locale
        ) {
          totalCount
          edges {
            node {
              id
            }
          }
        }
      }
    `,
    {
      systemId,
      campaignId,
      types: [type!],
      search: search || null,
      facets: facets.length > 0 ? facets : null,
      count: maximumCards,
      locale: listLocale,
    },
    { fetchPolicy: 'network-only' },
  );
  const edges = compendiumEntries?.edges;
  const ids = useMemo(() => (edges ?? []).map(({ node }) => node.id), [edges]);
  const total = compendiumEntries?.totalCount ?? ids.length;

  if (total > maximumCards) {
    return <TooManyCards count={total} />;
  }
  if (ids.length === 0) {
    return (
      <PrintMessage
        icon={<SearchX />}
        title={t`No entries found`}
        description={t`Go back and try another search or fewer filters.`}
      />
    );
  }
  return <Cards campaignId={campaignId} ids={ids} title={typePluralLabel(type!)} />;
}

function CompendiumPrint({ campaignId, listLocale }: { campaignId: string; listLocale: Locale }) {
  const { t } = useLingui();
  const [params] = useSearchParams();
  const filters = useMemo(() => readCompendiumFilters(params), [params]);
  const entryId = params.get('id');
  const ids = useMemo(() => (entryId ? [entryId] : []), [entryId]);
  const { campaign } = useLazyLoadQuery<printCompendiumPageCampaignQuery>(
    graphql`
      query printCompendiumPageCampaignQuery($id: ID!) {
        campaign(id: $id) {
          id
          ruleSystem {
            id
          }
        }
      }
    `,
    { id: campaignId },
    { fetchPolicy: 'network-only' },
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }
  if (entryId) {
    return <Cards campaignId={campaignId} ids={ids} title={null} />;
  }
  if (!isPrintableType(filters.type)) {
    return <ResourceNotFound backTo={campaignCompendiumPath(campaignId)} backLabel={t`Back to the compendium`} />;
  }
  return (
    <FilteredCards
      campaignId={campaignId}
      systemId={campaign.ruleSystem.id}
      filters={filters}
      listLocale={listLocale}
    />
  );
}

export function PrintCompendiumPage() {
  const { campaignId = '' } = useParams();
  const { locale } = useLocale();
  const [params] = useSearchParams();
  const entryId = params.get('id');
  const listParams = new URLSearchParams(params);
  listParams.delete(printLocaleParameter);

  return (
    <PrintLayout
      backTo={
        entryId ? compendiumEntryPath(campaignId, entryId) : campaignCompendiumPath(campaignId, listParams.toString())
      }
    >
      <CompendiumPrint campaignId={campaignId} listLocale={locale} />
    </PrintLayout>
  );
}
