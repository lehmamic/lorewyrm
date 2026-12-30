import { type ReactNode, useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { Entry } from '@lorewyrm/plugin-api';

import { CharacterFacts } from '../characters/character-facts';
import { CharacterStatusBadge } from '../characters/character-status-badge';
import { useBookArguments } from '../compendium/book-scope';
import { EntryFacts } from '../compendium/entry-facts';
import { EntryRelations } from '../compendium/entry-relations';
import { ruleShortTextOf, shortTextOf } from '../compendium/short-text';
import { splitDescription } from '../compendium/split-description';
import { facetsBesideRelations, factsBesideRelations, parseView } from '../compendium/use-entry-content';
import { useMarkTermLists } from '../compendium/use-term-lists';
import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import { parseTheme } from '../plugin-display/parse-theme';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { EdgeToEdgeDisplayContext } from '../plugin-display/plugin-display-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../rule-engine/use-localize';
import type { entrySummaryArticleQuery } from './__generated__/entrySummaryArticleQuery.graphql';
import type { entrySummaryCharacterQuery } from './__generated__/entrySummaryCharacterQuery.graphql';
import type { entrySummaryCompendiumQuery } from './__generated__/entrySummaryCompendiumQuery.graphql';
import type { entrySummaryStatblockQuery } from './__generated__/entrySummaryStatblockQuery.graphql';
import { SummaryRoot } from './entry-summary.styled';
import { LinkKind } from './link-kind';
import { LinkScope } from './link-scope';
import type { LinkTarget } from './link-target';
import { OpenEntryWithoutText } from './open-entry-without-text';
import { excerptOf } from './plain-text';
import { NotAvailable, SummaryText } from './summary-text';

const maximumFacts = 4;

type SummaryProps = { id: string; campaignId: string | null };

function ArticleSummaryBody({ id }: SummaryProps) {
  const { node } = useLazyLoadQuery<entrySummaryArticleQuery>(
    graphql`
      query entrySummaryArticleQuery($id: ID!) {
        node(id: $id) {
          __typename
          ... on Article {
            summary
            content
          }
        }
      }
    `,
    { id },
    { fetchPolicy: 'store-or-network' },
  );

  return node?.__typename === 'Article' ? (
    <SummaryText>{node.summary || excerptOf(node.content ?? '')}</SummaryText>
  ) : (
    <NotAvailable />
  );
}

function CharacterSummaryBody({ id }: SummaryProps) {
  const { character } = useLazyLoadQuery<entrySummaryCharacterQuery>(
    graphql`
      query entrySummaryCharacterQuery($characterId: ID!) {
        character(id: $characterId) {
          status
          ...characterFacts_character
        }
      }
    `,
    { characterId: id },
    { fetchPolicy: 'store-or-network' },
  );

  return character ? (
    <>
      <span>
        <CharacterStatusBadge status={character.status} />
      </span>
      <CharacterFacts character={character} inCampaign />
    </>
  ) : (
    <NotAvailable />
  );
}

function StatblockSummaryBody({ id }: SummaryProps) {
  const { locale } = useLocale();
  const { statblock } = useLazyLoadQuery<entrySummaryStatblockQuery>(
    graphql`
      query entrySummaryStatblockQuery($id: ID!, $locale: String!) {
        statblock(id: $id) {
          view(locale: $locale) {
            summary
          }
        }
      }
    `,
    { id, locale },
    { fetchPolicy: 'store-or-network' },
  );

  return statblock ? <SummaryText>{statblock.view?.summary ?? null}</SummaryText> : <NotAvailable />;
}

function PackSummary({ entry, head }: { entry: Entry; head: ReactNode }) {
  const measures = useMeasures();
  const localize = useLocalize();
  const markTermLists = useMarkTermLists();
  const views = useRuleEntries()?.pack.entryViews;
  const short = ruleShortTextOf(entry, localize, measures.text);
  const description = entry.description ? localize(entry.description) : '';
  const facts = splitDescription(description, { dropTables: true })
    .facts.slice(0, maximumFacts)
    .map(({ label, value }) => ({ label, value: measures.text(value) }));

  return (
    <SummaryRoot>
      {head}
      <LinkScope self={{ kind: LinkKind.Compendium, id: entry.id }}>
        <EntryFacts facts={markTermLists(entry.type, views?.[entry.type], facts)} />
      </LinkScope>
      {short && <SummaryText>{short}</SummaryText>}
      {!short && facts.length === 0 && <OpenEntryWithoutText id={entry.id} maximumFacts={maximumFacts} />}
    </SummaryRoot>
  );
}

function CompendiumSummary({ id, campaignId, head }: SummaryProps & { head: ReactNode }) {
  const measures = useMeasures();
  const { locale } = useLocale();
  const markTermLists = useMarkTermLists();
  const books = useBookArguments();
  const ruleEntry = useRuleEntries()?.find(id);
  const { compendiumEntriesByIds } = useLazyLoadQuery<entrySummaryCompendiumQuery>(
    graphql`
      query entrySummaryCompendiumQuery(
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
          id
          type
          view
          restricted
          language
          description
          summary
          summaryLanguage
          theme
          facets {
            key
            label
            values
          }
          relations {
            facet
            label
          }
          ...entryRelations_entry
        }
      }
    `,
    { ids: [id], campaignId, ...books, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = compendiumEntriesByIds[0];
  const theme = useMemo(() => parseTheme(entry?.theme), [entry?.theme]);

  if (!entry && ruleEntry?.isOpen) {
    return <PackSummary entry={ruleEntry.entry} head={head} />;
  }
  if (!entry || entry.restricted || ruleEntry?.isOpen === false) {
    return (
      <SummaryRoot>
        {head}
        <NotAvailable />
      </SummaryRoot>
    );
  }

  const text = (value: string) => measures.text(value, entry.language);
  const { subtitle, facts } = splitDescription(entry.description ?? '', { dropTables: true });
  const short = shortTextOf(entry, measures.text);
  const facets = facetsBesideRelations(entry.facets, entry.relations).map(({ label, values }) => ({
    label,
    value: values.join(', '),
  }));
  const hasFacts = facts.length > 0;
  const found = factsBesideRelations(hasFacts ? facts : facets, entry.relations).slice(0, maximumFacts);
  const shown = markTermLists(entry.type, parseView(entry.view), found).map((fact) => ({
    ...fact,
    value: text(fact.value),
  }));
  const hasNothing = entry.relations.length === 0 && shown.length === 0;

  return (
    <EdgeToEdgeDisplayContext value={true}>
      <PluginDisplay theme={theme}>
        <SummaryRoot>
          {head}
          {subtitle && (
            <Text size={TextSize.Small} color={TextColor.Muted}>
              {text(subtitle)}
            </Text>
          )}
          <EntryRelations entry={entry} language={entry.language} campaignId={campaignId} isShort />
          <LinkScope self={{ kind: LinkKind.Compendium, id: entry.id }}>
            <EntryFacts facts={shown} language={hasFacts ? entry.language : locale} />
          </LinkScope>
          {short && <SummaryText>{short}</SummaryText>}
          {!short && hasNothing && <OpenEntryWithoutText id={id} maximumFacts={maximumFacts} />}
        </SummaryRoot>
      </PluginDisplay>
    </EdgeToEdgeDisplayContext>
  );
}

const bodies = {
  [LinkKind.Article]: ArticleSummaryBody,
  [LinkKind.Character]: CharacterSummaryBody,
  [LinkKind.Statblock]: StatblockSummaryBody,
};

type EntrySummaryProps = { target: LinkTarget; campaignId: string | null; head: ReactNode };

export function EntrySummary({ target, campaignId, head }: EntrySummaryProps) {
  if (target.kind === LinkKind.Compendium) {
    return <CompendiumSummary id={target.id} campaignId={campaignId} head={head} />;
  }
  const Body = bodies[target.kind];

  return (
    <SummaryRoot>
      {head}
      <Body id={target.id} campaignId={campaignId} />
    </SummaryRoot>
  );
}
