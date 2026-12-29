import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';
import { fetchQuery, graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { Link } from 'react-router';

import { Combobox, Field, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { ArticleCategory } from '../articles/article-category';
import { ArticleCategoryIcon } from '../articles/article-category-icon';
import type { ArticleListItem } from '../articles/article-list-item';
import { useArticleLabels } from '../articles/use-article-labels';
import { useChangeWithUndo } from '../feedback/use-change-with-undo';
import { useErrorToast } from '../feedback/use-error-toast';
import { linkedRootProps, LinkedRow } from '../lists/linked-list';
import { LinkedItems } from '../lists/linked-list.styled';
import { campaignEncountersPath, campaignPlanPath } from '../routing/app-path';
import type { npcAppearancesQuery } from './__generated__/npcAppearancesQuery.graphql';
import { NpcControl, NpcControlWide } from './npc.styled';
import { useSetArticleNpcMutation } from './use-set-article-npc-mutation';

const query = graphql`
  query npcAppearancesQuery($id: ID!) {
    node(id: $id) {
      ... on Article {
        appearsIn {
          articles {
            articleId
            name
            category
          }
          encounters {
            encounterId
            title
          }
          assignedArticleIds
        }
      }
    }
  }
`;

export type NpcAppearancesProps = {
  campaignId: string;
  articleId: string;
  articles: readonly ArticleListItem[];
};

export function NpcAppearances({ campaignId, articleId, articles: campaignArticles }: NpcAppearancesProps) {
  const { t } = useLingui();
  const { categoryLabel } = useArticleLabels();
  const environment = useRelayEnvironment();
  const showError = useErrorToast();
  const changeWithUndo = useChangeWithUndo();
  const { execute } = useSetArticleNpcMutation();
  const { node } = useLazyLoadQuery<npcAppearancesQuery>(
    query,
    { id: articleId },
    { fetchPolicy: 'store-and-network' },
  );
  const articles = node?.appearsIn?.articles ?? [];
  const encounters = node?.appearsIn?.encounters ?? [];
  const assignedIds = node?.appearsIn?.assignedArticleIds ?? [];
  const holders = campaignArticles.filter(
    ({ id, category, isCampaignArticle }) =>
      isCampaignArticle &&
      (category === ArticleCategory.Plot || category === ArticleCategory.Scene) &&
      !assignedIds.includes(id),
  );

  // The mutation answers with the plot or scene, so the appearances of the NPC are asked again
  const set = async (holderId: string, isAssigned: boolean) => {
    await execute({ input: { id: holderId, npcId: articleId, isAssigned } });
    fetchQuery<npcAppearancesQuery>(environment, query, { id: articleId }).subscribe({ error: showError });
  };

  return (
    <NpcControl {...linkedRootProps}>
      {articles.length + encounters.length === 0 ? (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`No plot, scene or encounter names this NPC yet.`}
        </Text>
      ) : (
        <NpcControlWide>
          <LinkedItems aria-label={t`Appears in`}>
            {articles.map((article) => {
              const { articleId: holderId, name, category } = article;

              return (
                <LinkedRow
                  key={holderId}
                  icon={<ArticleCategoryIcon category={category} />}
                  title={<Link to={campaignPlanPath(campaignId, holderId)}>{name}</Link>}
                  remove={
                    assignedIds.includes(holderId)
                      ? {
                          label: t`Remove from ${name}`,
                          onRemove: () =>
                            void changeWithUndo(
                              t`Removed from ${name}`,
                              () => set(holderId, false),
                              () => set(holderId, true),
                            ),
                        }
                      : null
                  }
                />
              );
            })}
            {encounters.map((encounter) => (
              <LinkedRow
                key={encounter.encounterId}
                icon={<Swords aria-hidden />}
                title={<Link to={campaignEncountersPath(campaignId, encounter.encounterId)}>{encounter.title}</Link>}
              />
            ))}
          </LinkedItems>
        </NpcControlWide>
      )}
      <NpcControlWide>
        <Field label={t`Add to a plot or scene`}>
          <Combobox
            options={holders.map(({ id, name, category, searchTexts }) => ({
              value: id,
              keywords: [...searchTexts],
              label: name,
              description: categoryLabel(category),
            }))}
            value={null}
            onValueChange={(holderId) => void set(holderId, true).catch(showError)}
            placeholder={t`Pick a plot or scene`}
            searchPlaceholder={t`Search plots and scenes`}
            emptyText={t`No plot or scene found`}
          />
        </Field>
      </NpcControlWide>
    </NpcControl>
  );
}
