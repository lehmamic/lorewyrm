import { useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useParams } from 'react-router';

import { ContentArea, ContentWidth, Spinner } from '@lorewyrm/design-system';

import { parseEntryTypeDefinition } from '../../compendium/parse-entry-type-definition';
import {
  compendiumFilterSchema,
  compendiumFilterSearch,
  type CompendiumFilterState,
  knownCompendiumFilters,
} from '../../compendium/use-compendium-filters';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import type { Locale } from '../../i18n/locale';
import { useLocale } from '../../i18n/locale-provider';
import { PrintEntryCards } from '../../print/cards/print-entry-cards';
import { isPrintableType } from '../../print/cards/printable-types';
import { maximumCards, TooManyCards } from '../../print/cards/too-many-cards';
import { PrintLayout } from '../../print/print-layout';
import { PrintMessage } from '../../print/print-message';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { AppPath, compendiumEntryPath, compendiumPath } from '../../routing/app-path';
import { optionalParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { RulesLoadError } from '../../rule-engine/rules-load-error';
import { RulesNeedUpdate } from '../../rule-engine/rules-need-update';
import { useRulePack, useRulePackFailure } from '../../rule-engine/use-rule-pack';
import { ResourceNotFound } from '../not-found/resource-not-found';
import type { printCompendiumPageCampaignQuery } from './__generated__/printCompendiumPageCampaignQuery.graphql';
import type { printCompendiumPageCardsQuery } from './__generated__/printCompendiumPageCardsQuery.graphql';
import type { printCompendiumPageFiltersQuery } from './__generated__/printCompendiumPageFiltersQuery.graphql';
import type { printCompendiumPageListQuery } from './__generated__/printCompendiumPageListQuery.graphql';

const printedSchema: UrlSchema<CompendiumFilterState & { entryId: string | null }> = {
  entryId: optionalParameter('id'),
  type: compendiumFilterSchema.type,
  search: compendiumFilterSchema.search,
  facets: compendiumFilterSchema.facets,
};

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
  const { campaign, compendiumEntriesByIds } = useFreshQuery<printCompendiumPageCardsQuery>(
    graphql`
      query printCompendiumPageCardsQuery($ids: [String!]!, $campaignId: ID!, $locale: String!) {
        campaign(id: $campaignId) {
          id
          rulePlugin {
            ...useRulePack_plugin
          }
          rulePluginNeedsClientUpdate
        }
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          ...printEntryCards_entries
        }
      }
    `,
    { ids, campaignId, locale },
  );
  const pack = useRulePack(campaign?.rulePlugin);
  const { hasFailed, retry } = useRulePackFailure(campaign?.rulePlugin);
  const [first] = compendiumEntriesByIds;

  if (!first) {
    return <ResourceNotFound backTo={compendiumPath(campaignId)} backLabel={t`Back to the compendium`} />;
  }
  if (campaign?.rulePluginNeedsClientUpdate) {
    return (
      <ContentArea width={ContentWidth.Form}>
        <RulesNeedUpdate />
      </ContentArea>
    );
  }
  if (hasFailed || (campaign?.rulePlugin && pack === null)) {
    return (
      <ContentArea width={ContentWidth.Form}>
        <RulesLoadError onRetry={retry} />
      </ContentArea>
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
      packViews={pack?.entryViews}
      attribution={pack?.attribution}
      theme={pack?.theme}
    />
  );
}

function FilteredCards({ campaignId, systemId, filters, listLocale }: FilteredCardsProps) {
  const { t } = useLingui();
  const { typePluralLabel } = useEntryTypeLabels();
  const { type, search } = filters;
  const { compendiumFilters } = useLazyLoadQuery<printCompendiumPageFiltersQuery>(
    graphql`
      query printCompendiumPageFiltersQuery($systemId: String!, $campaignId: ID!, $type: String, $locale: String!) {
        compendiumFilters(systemId: $systemId, campaignId: $campaignId, type: $type, locale: $locale) {
          types {
            type
            typeDefinition
          }
          facets {
            key
            values {
              value
            }
          }
        }
      }
    `,
    { systemId, campaignId, type, locale: listLocale },
    { fetchPolicy: 'store-or-network' },
  );
  const { facets } = knownCompendiumFilters(filters, compendiumFilters);
  const { compendiumEntries } = useFreshQuery<printCompendiumPageListQuery>(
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
          hideUnlisted: true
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
  const definition = parseEntryTypeDefinition(
    compendiumFilters.types.find((candidate) => candidate.type === type)?.typeDefinition,
  );
  return <Cards campaignId={campaignId} ids={ids} title={typePluralLabel(type!, definition)} />;
}

function CompendiumPrint({ campaignId, listLocale }: { campaignId: string; listLocale: Locale }) {
  const { t } = useLingui();
  const [{ entryId, ...filters }] = useUrlState(printedSchema);
  const ids = useMemo(() => (entryId ? [entryId] : []), [entryId]);
  const { campaign } = useFreshQuery<printCompendiumPageCampaignQuery>(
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
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }
  if (entryId) {
    return <Cards campaignId={campaignId} ids={ids} title={null} />;
  }
  if (!isPrintableType(filters.type)) {
    return <ResourceNotFound backTo={compendiumPath(campaignId)} backLabel={t`Back to the compendium`} />;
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
  const [{ entryId, ...filters }] = useUrlState(printedSchema);

  return (
    <PrintLayout
      backTo={
        entryId ? compendiumEntryPath(campaignId, entryId) : compendiumPath(campaignId, compendiumFilterSearch(filters))
      }
    >
      <CompendiumPrint campaignId={campaignId} listLocale={locale} />
    </PrintLayout>
  );
}
