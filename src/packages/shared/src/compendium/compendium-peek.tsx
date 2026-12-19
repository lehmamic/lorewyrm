import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useLocale } from '../i18n/locale-provider';
import { PeekFrame, PeekMessage } from '../links/peek-frame';
import { MarkdownText } from '../markdown/markdown-text';
import { compendiumEntryPath } from '../routing/app-path';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../rule-engine/use-localize';
import type { compendiumPeekQuery } from './__generated__/compendiumPeekQuery.graphql';
import { CompendiumEntryView } from './compendium-entry-view';
import { useIncludeOwnBooks } from './own-books-context';

export function CompendiumPeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const isAdministrator = useIsAdministrator();
  const localize = useLocalize();
  const includeOwnBooks = useIncludeOwnBooks();
  const data = useLazyLoadQuery<compendiumPeekQuery>(
    graphql`
      query compendiumPeekQuery($ids: [String!]!, $campaignId: ID, $includeOwnBooks: Boolean!, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: $includeOwnBooks, locale: $locale) {
          name
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [id], campaignId, includeOwnBooks, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];
  const packed = useRuleEntries()?.find(id)?.entry;

  if (!entry && packed) {
    return (
      <PeekFrame title={localize(packed.name)} path={null}>
        {packed.description && <MarkdownText>{localize(packed.description)}</MarkdownText>}
      </PeekFrame>
    );
  }
  if (!entry) {
    return <PeekMessage title={t`Entry not found`} description={t`The compendium has no such entry.`} />;
  }

  return (
    <PeekFrame title={entry.name} path={campaignId || isAdministrator ? compendiumEntryPath(campaignId, id) : null}>
      <CompendiumEntryView entry={entry} campaignId={campaignId} />
    </PeekFrame>
  );
}
