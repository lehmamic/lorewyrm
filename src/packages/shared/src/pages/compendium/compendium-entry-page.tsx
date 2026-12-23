import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import { VisuallyHidden } from '@lorewyrm/design-system';

import { CompendiumEntryView } from '../../compendium/compendium-entry-view';
import { EntryRarityName } from '../../compendium/entry-rarity';
import { EntryVersionNotice } from '../../compendium/entry-version-notice';
import { systemIdOf, systemSearch } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { isPrintableType } from '../../print/cards/printable-types';
import { PrintLink } from '../../print/print-link';
import { compendiumEntryPath, compendiumEntryPrintPath, compendiumPath } from '../../routing/app-path';
import { optionalParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { compendiumEntryPageQuery } from './__generated__/compendiumEntryPageQuery.graphql';

const entrySearchSchema: UrlSchema<{ version: string | null }> = { version: optionalParameter('version') };

function EntryDetail({ campaignId, entryId }: { campaignId: string | null; entryId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [{ version }] = useUrlState(entrySearchSchema);
  const listPath = compendiumPath(campaignId, campaignId ? undefined : systemSearch(systemIdOf(entryId)));
  const data = useLazyLoadQuery<compendiumEntryPageQuery>(
    graphql`
      query compendiumEntryPageQuery(
        $ids: [String!]!
        $campaignId: ID
        $version: String
        $hasVersion: Boolean!
        $locale: String!
      ) {
        applyingEntries: compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale)
          @include(if: $hasVersion) {
          textSource
        }
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, preferredSource: $version, locale: $locale) {
          name
          type
          restricted
          textSource
          rarity {
            level
            name
          }
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, version, hasVersion: version !== null, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];
  const applyingSource = data.applyingEntries?.[0]?.textSource;
  const showsApplyingVersion = !version || entry?.textSource === applyingSource;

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
        showsApplyingVersion &&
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
      {version && entry.textSource && applyingSource && (
        <EntryVersionNotice
          version={version}
          shownSource={entry.textSource}
          applyingSource={applyingSource}
          applyingPath={compendiumEntryPath(campaignId, entryId)}
        />
      )}
      <CompendiumEntryView entry={entry} campaignId={campaignId} preferredSource={version} hasSideColumn />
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
