import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { CharacterFacts } from '../characters/character-facts';
import { CharacterStatusBadge } from '../characters/character-status-badge';
import { EntryFacts } from '../compendium/entry-facts';
import { useIncludeOwnBooks } from '../compendium/own-books-context';
import { splitDescription } from '../compendium/split-description';
import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import { parseTheme } from '../plugin-display/parse-theme';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { EdgeToEdgeDisplayContext } from '../plugin-display/plugin-display-context';
import type { entrySummaryArticleQuery } from './__generated__/entrySummaryArticleQuery.graphql';
import type { entrySummaryCharacterQuery } from './__generated__/entrySummaryCharacterQuery.graphql';
import type { entrySummaryCompendiumQuery } from './__generated__/entrySummaryCompendiumQuery.graphql';
import type { entrySummaryStatblockQuery } from './__generated__/entrySummaryStatblockQuery.graphql';
import { SummaryRoot } from './entry-summary.styled';
import { LinkKind } from './link-kind';
import type { LinkTarget } from './link-target';
import { excerptOf } from './plain-text';

const maximumFacts = 4;

type SummaryProps = { id: string; campaignId: string | null };

function SummaryText({ children }: { children: string | null }) {
  const { t } = useLingui();

  return children ? (
    <Text size={TextSize.Small}>{children}</Text>
  ) : (
    <Text size={TextSize.Small} color={TextColor.Muted}>{t`No short version yet.`}</Text>
  );
}

function NotAvailable() {
  const { t } = useLingui();

  return <Text size={TextSize.Small} color={TextColor.Muted}>{t`This entry is not available.`}</Text>;
}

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

function CompendiumSummary({ id, campaignId, head }: SummaryProps & { head: ReactNode }) {
  const measures = useMeasures();
  const { locale } = useLocale();
  const includeOwnBooks = useIncludeOwnBooks();
  const { compendiumEntriesByIds } = useLazyLoadQuery<entrySummaryCompendiumQuery>(
    graphql`
      query entrySummaryCompendiumQuery(
        $ids: [String!]!
        $campaignId: ID
        $includeOwnBooks: Boolean!
        $locale: String!
      ) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: $includeOwnBooks, locale: $locale) {
          restricted
          language
          description
          theme
          facets {
            label
            values
          }
        }
      }
    `,
    { ids: [id], campaignId, includeOwnBooks, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = compendiumEntriesByIds[0];
  const theme = useMemo(() => parseTheme(entry?.theme), [entry?.theme]);

  if (!entry || entry.restricted) {
    return (
      <SummaryRoot>
        {head}
        <NotAvailable />
      </SummaryRoot>
    );
  }

  const text = (value: string) => measures.text(value, entry.language);
  const { subtitle, facts, body } = splitDescription(entry.description ?? '', { dropTables: true });
  const facets = entry.facets.map(({ label, values }) => ({ label, value: values.join(', ') }));
  const shown = (facts.length > 0 ? facts : facets).slice(0, maximumFacts).map(({ label, value }) => ({
    label,
    value: text(value),
  }));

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
          <EntryFacts facts={shown} />
          {(body || shown.length === 0) && <SummaryText>{excerptOf(text(body))}</SummaryText>}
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
