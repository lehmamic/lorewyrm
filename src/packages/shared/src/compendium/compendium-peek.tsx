import { useLingui } from '@lingui/react/macro';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Text, TextColor } from '@lorewyrm/design-system';
import { type Entry, rarityOf } from '@lorewyrm/plugin-api';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useLocale } from '../i18n/locale-provider';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { OpenEntryWithoutText } from '../links/open-entry-without-text';
import { PeekFrame, PeekMessage } from '../links/peek-frame';
import { PluginText } from '../links/plugin-text';
import { MarkdownText } from '../markdown/markdown-text';
import { useMeasures } from '../measures/use-measures';
import { HeaderLineText } from '../plugin-display/header-line.styled';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { compendiumEntryPath } from '../routing/app-path';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../rule-engine/use-localize';
import type { compendiumPeekQuery } from './__generated__/compendiumPeekQuery.graphql';
import { BookScope, useBookArguments, useBookScope } from './book-scope';
import { CompendiumEntryView } from './compendium-entry-view';
import { EntryCard } from './entry-card.styled';
import { EntryFacts } from './entry-facts';
import { EntryRarityBadge, EntryRarityName } from './entry-rarity';
import { splitDescription } from './split-description';
import { useMarkTermLists } from './use-term-lists';

// The text of an entry that only the plugin has. Its facts stand apart when one of them is a list of terms.
function PackedText({ entry, text }: { entry: Entry; text: string }) {
  const measures = useMeasures();
  const markTermLists = useMarkTermLists();
  const views = useRuleEntries()?.pack.entryViews;
  const { subtitle, facts: head, body } = splitDescription(measures.text(text), { dropTables: false });
  const facts = markTermLists(entry.type, views?.[entry.type], head);

  if (!facts.some(({ isTermList }) => isTermList)) {
    return <MarkdownText>{measures.text(text)}</MarkdownText>;
  }
  return (
    <EntryCard>
      {subtitle && (
        <HeaderLineText>
          <PluginText>{subtitle}</PluginText>
        </HeaderLineText>
      )}
      <EntryFacts facts={facts} isLinked />
      {body && <MarkdownText>{body}</MarkdownText>}
    </EntryCard>
  );
}

export function CompendiumPeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const isAdministrator = useIsAdministrator();
  const localize = useLocalize();
  const books = useBookArguments();
  const bookScope = useBookScope();
  const data = useLazyLoadQuery<compendiumPeekQuery>(
    graphql`
      query compendiumPeekQuery(
        $ids: [String!]!
        $campaignId: ID
        $includeOwnBooks: Boolean!
        $onlyAssigned: Boolean!
        $locale: String!
      ) {
        compendiumEntriesByIds(
          ids: $ids
          campaignId: $campaignId
          includeOwnBooks: $includeOwnBooks
          onlyAssigned: $onlyAssigned
          locale: $locale
        ) {
          name
          restricted
          description
          facets {
            key
          }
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
    { ids: [id], campaignId, ...books, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];
  const ruleEntries = useRuleEntries();
  const ruleEntry = ruleEntries?.find(id);
  const packed = ruleEntry?.entry;
  const isClosedToCharacter =
    bookScope !== BookScope.Reader && (ruleEntry?.isOpen === false || entry?.restricted === true);

  if (isClosedToCharacter) {
    return (
      <PeekFrame title={entry?.name ?? (packed ? localize(packed.name) : t`Entry not found`)} path={null}>
        <Text color={TextColor.Muted}>{t`This entry is not available.`}</Text>
      </PeekFrame>
    );
  }
  if (!entry && packed) {
    const found = ruleEntries && rarityOf(ruleEntries.pack, packed);
    const rarity = found && { level: found.level, name: localize(found.name) };
    return (
      <PeekFrame title={<EntryRarityName rarity={rarity}>{localize(packed.name)}</EntryRarityName>} path={null}>
        <PluginDisplay theme={ruleEntries?.pack.theme}>
          <EntryRarityBadge rarity={rarity} />
          {packed.description ? (
            <LinkScope self={{ kind: LinkKind.Compendium, id: packed.id }}>
              <PackedText entry={packed} text={localize(packed.description)} />
            </LinkScope>
          ) : (
            ruleEntry?.isOpen && (
              <EntryCard>
                <OpenEntryWithoutText id={packed.id} />
              </EntryCard>
            )
          )}
        </PluginDisplay>
      </PeekFrame>
    );
  }
  if (!entry) {
    return <PeekMessage title={t`Entry not found`} description={t`The compendium has no such entry.`} />;
  }

  const hasPage = campaignId !== null || isAdministrator || entry.sources.some(({ kind }) => kind === 'srd');
  const isOpen = !entry.restricted && ruleEntry?.isOpen !== false;
  const isExplainedByPlugin = ruleEntries?.pluginId && isOpen && !entry.description && entry.facets.length === 0;
  const view = <CompendiumEntryView entry={entry} campaignId={campaignId} />;

  return (
    <PeekFrame
      title={<EntryRarityName rarity={entry.rarity}>{entry.name}</EntryRarityName>}
      path={hasPage ? compendiumEntryPath(campaignId, id) : null}
    >
      {isExplainedByPlugin ? (
        <PluginDisplay theme={ruleEntries.pack.theme}>
          <EntryCard>
            <OpenEntryWithoutText id={id} fallback={null} />
            {view}
          </EntryCard>
        </PluginDisplay>
      ) : (
        view
      )}
    </PeekFrame>
  );
}
