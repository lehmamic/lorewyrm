import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Avatar, AvatarSize, Spinner, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { CharacterAvatar } from '../characters/character-avatar';
import { useLocale } from '../i18n/locale-provider';
import { LinkKind } from '../links/link-kind';
import { QueryBoundary } from '../relay/query-boundary';
import { campaignNpcsPath } from '../routing/app-path';
import type { npcCardsEntriesQuery } from './__generated__/npcCardsEntriesQuery.graphql';
import type { npcCardsQuery } from './__generated__/npcCardsQuery.graphql';
import type { LoadedCampaignRules } from './campaign-rules';
import { type NpcEntries, NpcValues } from './npc-values';
import { RunCard } from './run-card';
import { RunCards } from './run-card.styled';

const maximumNodes = 50;

export type RunNpc = { id: string; name: string; role: string | null };

type NpcCardsProps = { campaignId: string; npcs: readonly RunNpc[]; rules: LoadedCampaignRules | null };

type NpcCardProps = { campaignId: string; npc: RunNpc; avatar?: ReactNode; children?: ReactNode };

function NpcCard({ campaignId, npc: { id, name, role }, avatar, children }: NpcCardProps) {
  return (
    <RunCard
      reference={{ kind: LinkKind.Article, id }}
      path={campaignNpcsPath(campaignId, id)}
      name={name}
      detail={role}
      avatar={avatar ?? <Avatar name={name} alt="" size={AvatarSize.Medium} />}
    >
      {children}
    </RunCard>
  );
}

function StatblockEntries({
  ids,
  campaignId,
  children,
}: {
  ids: string[];
  campaignId: string;
  children: (entries: NpcEntries) => ReactNode;
}) {
  const { locale } = useLocale();
  const { compendiumEntriesByIds } = useLazyLoadQuery<npcCardsEntriesQuery>(
    graphql`
      query npcCardsEntriesQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          ...npcValues_entry
        }
      }
    `,
    { ids, campaignId, locale },
    { fetchPolicy: 'store-and-network' },
  );

  return children({ entries: compendiumEntriesByIds });
}

function LoadedNpcCards({ campaignId, npcs, rules }: NpcCardsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { nodes } = useLazyLoadQuery<npcCardsQuery>(
    graphql`
      query npcCardsQuery($ids: [ID!]!, $locale: String!) {
        nodes(ids: $ids) {
          ... on Article {
            id
            npc {
              statblock {
                entryId
                character {
                  id
                  ...characterAvatar_character
                }
              }
            }
            ...npcValues_article @alias(as: "values")
          }
        }
      }
    `,
    { ids: npcs.map(({ id }) => id), locale },
    { fetchPolicy: 'store-and-network' },
  );
  const articles = new Map(nodes.flatMap((node) => (node?.id ? [[node.id, node]] : [])));
  const entryIds = [...new Set(nodes.flatMap((node) => node?.npc?.statblock?.entryId ?? []))].sort();
  const cards = (statblockEntries: NpcEntries) =>
    npcs.map((npc) => {
      const article = articles.get(npc.id);
      const character = article?.npc?.statblock?.character;

      return (
        <NpcCard
          key={npc.id}
          campaignId={campaignId}
          npc={npc}
          avatar={character && <CharacterAvatar character={character} size={AvatarSize.Medium} />}
        >
          {rules && article?.values && (
            <NpcValues article={article.values} rules={rules} statblockEntries={statblockEntries} />
          )}
        </NpcCard>
      );
    });

  return entryIds.length > 0 ? (
    <QueryBoundary
      fallback={cards({ pending: <Spinner label={t`Loading the stat block`} /> })}
      errorFallback={cards({
        pending: (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {t`This could not be loaded`}
          </Text>
        ),
      })}
    >
      <StatblockEntries ids={entryIds} campaignId={campaignId}>
        {cards}
      </StatblockEntries>
    </QueryBoundary>
  ) : (
    cards({ pending: null })
  );
}

export function NamedNpcCards({ campaignId, npcs }: Omit<NpcCardsProps, 'rules'>) {
  return (
    <RunCards>
      {npcs.map((npc) => (
        <NpcCard key={npc.id} campaignId={campaignId} npc={npc} />
      ))}
    </RunCards>
  );
}

export function NpcCards({ campaignId, npcs, rules }: NpcCardsProps) {
  const { t } = useLingui();
  const parts = Array.from({ length: Math.ceil(npcs.length / maximumNodes) }, (_, index) =>
    npcs.slice(index * maximumNodes, (index + 1) * maximumNodes),
  );

  return (
    <RunCards>
      {parts.map((part) => {
        const named = (note: ReactNode) =>
          part.map((npc) => (
            <NpcCard key={npc.id} campaignId={campaignId} npc={npc}>
              {note}
            </NpcCard>
          ));

        return (
          <QueryBoundary
            key={part[0]!.id}
            fallback={named(<Spinner label={t`Loading`} />)}
            errorFallback={named(
              <Text size={TextSize.Small} color={TextColor.Muted}>
                {t`This could not be loaded`}
              </Text>,
            )}
          >
            <LoadedNpcCards campaignId={campaignId} npcs={part} rules={rules} />
          </QueryBoundary>
        );
      })}
    </RunCards>
  );
}
