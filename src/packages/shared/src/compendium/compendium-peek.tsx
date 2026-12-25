import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { rarityOf } from '@lorewyrm/plugin-api';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useLocale } from '../i18n/locale-provider';
import { PeekFrame, PeekMessage } from '../links/peek-frame';
import { MarkdownText } from '../markdown/markdown-text';
import { useMeasures } from '../measures/use-measures';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { compendiumEntryPath } from '../routing/app-path';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../rule-engine/use-localize';
import type { compendiumPeekQuery } from './__generated__/compendiumPeekQuery.graphql';
import { CompendiumEntryView } from './compendium-entry-view';
import { EntryRarityBadge, EntryRarityName } from './entry-rarity';
import { useIncludeOwnBooks } from './own-books-context';

export function CompendiumPeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const isAdministrator = useIsAdministrator();
  const localize = useLocalize();
  const measures = useMeasures();
  const includeOwnBooks = useIncludeOwnBooks();
  const data = useLazyLoadQuery<compendiumPeekQuery>(
    graphql`
      query compendiumPeekQuery($ids: [String!]!, $campaignId: ID, $includeOwnBooks: Boolean!, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: $includeOwnBooks, locale: $locale) {
          name
          rarity {
            level
            name
          }
          sources {
            kind
          }
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [id], campaignId, includeOwnBooks, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];
  const ruleEntries = useRuleEntries();
  const packed = ruleEntries?.find(id)?.entry;

  if (!entry && packed) {
    const found = ruleEntries && rarityOf(ruleEntries.pack, packed);
    const rarity = found && { level: found.level, name: localize(found.name) };
    return (
      <PeekFrame title={<EntryRarityName rarity={rarity}>{localize(packed.name)}</EntryRarityName>} path={null}>
        <PluginDisplay theme={ruleEntries?.pack.theme}>
          <EntryRarityBadge rarity={rarity} />
          {packed.description && <MarkdownText>{measures.text(localize(packed.description))}</MarkdownText>}
        </PluginDisplay>
      </PeekFrame>
    );
  }
  if (!entry) {
    return <PeekMessage title={t`Entry not found`} description={t`The compendium has no such entry.`} />;
  }

  const hasPage = campaignId !== null || isAdministrator || entry.sources.some(({ kind }) => kind === 'srd');

  return (
    <PeekFrame
      title={<EntryRarityName rarity={entry.rarity}>{entry.name}</EntryRarityName>}
      path={hasPage ? compendiumEntryPath(campaignId, id) : null}
    >
      <CompendiumEntryView entry={entry} campaignId={campaignId} />
    </PeekFrame>
  );
}
