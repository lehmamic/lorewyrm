import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Heading, HeadingSize, Spinner, Text, TextColor } from '@lorewyrm/design-system';

import type { ArticleListItem } from '../articles/article-list-item';
import { ancestorIds } from '../articles/article-tree';
import { useChangeWithUndo } from '../feedback/use-change-with-undo';
import { useErrorToast } from '../feedback/use-error-toast';
import { LinkedRow, LinkedSection } from '../lists/linked-list';
import { LinkedDetail, LinkedItems } from '../lists/linked-list.styled';
import { QueryBoundary } from '../relay/query-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignNpcsPath } from '../routing/app-path';
import type { articleNpcsQuery } from './__generated__/articleNpcsQuery.graphql';
import { NpcPicker } from './npc-picker';
import { useAssignedNpcs } from './use-assigned-npcs';
import { useNpcChoices } from './use-npc-choices';
import { useSetArticleNpcMutation } from './use-set-article-npc-mutation';

export type ArticleNpcsProps = {
  campaignId: string;
  articleId: string;
  articles: readonly ArticleListItem[];
};

function LoadedNpcs({ campaignId, articleId, articles }: ArticleNpcsProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const changeWithUndo = useChangeWithUndo();
  const { execute } = useSetArticleNpcMutation();
  const { campaign, node } = useRevisitedQuery<articleNpcsQuery>(
    graphql`
      query articleNpcsQuery($campaignId: ID!, $id: ID!) {
        campaign(id: $campaignId) {
          id
          ...useNpcChoices_campaign
        }
        node(id: $id) {
          ... on Article {
            ...useAssignedNpcs_article @alias(as: "cast")
          }
        }
      }
    `,
    { campaignId, id: articleId },
  );
  const assigned = useAssignedNpcs(node?.cast);
  const choices = useNpcChoices(campaign);
  // An NPC from below can still be assigned here, and then counts for every scene below
  const holderIds = [articleId, ...ancestorIds(articles, articleId)];
  const heldIds = assigned.filter(({ sourceId }) => holderIds.includes(sourceId)).map(({ npcId }) => npcId);
  const set = (npcId: string, isAssigned: boolean) => execute({ input: { id: articleId, npcId, isAssigned } });

  return (
    <>
      {assigned.length > 0 ? (
        <LinkedItems aria-labelledby="article-npcs-heading">
          {assigned.map(({ npcId, name, role, sourceId, sourceName }) => (
            <LinkedRow
              key={npcId}
              title={<Link to={campaignNpcsPath(campaignId, npcId)}>{name}</Link>}
              remove={
                sourceId === articleId
                  ? {
                      label: t`Remove ${name} from here`,
                      onRemove: () =>
                        void changeWithUndo(
                          t`Removed ${name} from here`,
                          () => set(npcId, false),
                          () => set(npcId, true),
                        ),
                    }
                  : null
              }
            >
              {role && <LinkedDetail>{role}</LinkedDetail>}
              {sourceId !== articleId && <LinkedDetail>{t`From ${sourceName}`}</LinkedDetail>}
            </LinkedRow>
          ))}
        </LinkedItems>
      ) : (
        <Text color={TextColor.Muted}>{t`No NPC here yet.`}</Text>
      )}
      <NpcPicker
        npcs={choices.filter(({ id }) => !heldIds.includes(id))}
        onPick={(npcId) => void set(npcId, true).catch(showError)}
      />
    </>
  );
}

export function ArticleNpcs(props: ArticleNpcsProps) {
  const { t } = useLingui();

  return (
    <LinkedSection labelledBy="article-npcs-heading">
      <Heading level={3} size={HeadingSize.Small} id="article-npcs-heading">
        {t`NPCs`}
      </Heading>
      <QueryBoundary
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      >
        <LoadedNpcs {...props} />
      </QueryBoundary>
    </LinkedSection>
  );
}
