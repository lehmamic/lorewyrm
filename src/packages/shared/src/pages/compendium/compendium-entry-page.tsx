import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import { VisuallyHidden } from '@dm-tool/design-system';

import { CompendiumEntryView } from '../../compendium/compendium-entry-view';
import { useLocale } from '../../i18n/locale-provider';
import { isPrintableType } from '../../print/cards/printable-types';
import { PrintLink } from '../../print/print-link';
import { campaignCompendiumPath, compendiumEntryPrintPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { compendiumEntryPageQuery } from './__generated__/compendiumEntryPageQuery.graphql';

function EntryDetail({ campaignId, entryId }: { campaignId: string; entryId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<compendiumEntryPageQuery>(
    graphql`
      query compendiumEntryPageQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          type
          restricted
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];

  if (!entry) {
    return <ResourceNotFound backTo={campaignCompendiumPath(campaignId)} backLabel={t`Back to the compendium`} />;
  }

  return (
    <Page
      title={entry.name}
      description={<Link to={campaignCompendiumPath(campaignId)}>{t`Compendium`}</Link>}
      actions={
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
      <CompendiumEntryView entry={entry} campaignId={campaignId} />
    </Page>
  );
}

export function CompendiumEntryPage() {
  const { campaignId = '', entryId = '' } = useParams();

  return (
    <PageQueryBoundary key={`${campaignId}/${entryId}`}>
      <EntryDetail campaignId={campaignId} entryId={entryId} />
    </PageQueryBoundary>
  );
}
