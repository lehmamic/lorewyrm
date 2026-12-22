import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import { VisuallyHidden } from '@lorewyrm/design-system';

import { CompendiumEntryView } from '../../compendium/compendium-entry-view';
import { EntryRarityName } from '../../compendium/entry-rarity';
import { systemIdOf, systemSearch } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { isPrintableType } from '../../print/cards/printable-types';
import { PrintLink } from '../../print/print-link';
import { compendiumEntryPrintPath, compendiumPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { compendiumEntryPageQuery } from './__generated__/compendiumEntryPageQuery.graphql';

function EntryDetail({ campaignId, entryId }: { campaignId: string | null; entryId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const listPath = compendiumPath(campaignId, campaignId ? undefined : systemSearch(systemIdOf(entryId)));
  const data = useLazyLoadQuery<compendiumEntryPageQuery>(
    graphql`
      query compendiumEntryPageQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          type
          restricted
          rarity {
            level
            name
          }
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];

  if (!entry) {
    return <ResourceNotFound backTo={listPath} backLabel={t`Back to the compendium`} />;
  }

  return (
    <Page
      title={<EntryRarityName rarity={entry.rarity}>{entry.name}</EntryRarityName>}
      description={<Link to={listPath}>{t`Compendium`}</Link>}
      actions={
        campaignId &&
        !entry.restricted &&
        isPrintableType(entry.type) && (
          <PrintLink
            id="compendium.print.entry"
            label={t`Print card`}
            path={compendiumEntryPrintPath(campaignId, entryId)}
          />
        )
      }
    >
      <VisuallyHidden asChild>
        <h2>{t`Details`}</h2>
      </VisuallyHidden>
      <CompendiumEntryView entry={entry} campaignId={campaignId} hasSideColumn />
    </Page>
  );
}

export function CompendiumEntryPage() {
  const { campaignId = null, entryId = '' } = useParams();

  return (
    <PageQueryBoundary key={`${campaignId}/${entryId}`}>
      <EntryDetail campaignId={campaignId} entryId={entryId} />
    </PageQueryBoundary>
  );
}
