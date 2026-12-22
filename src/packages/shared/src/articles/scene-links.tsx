import { useLingui } from '@lingui/react/macro';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Heading, HeadingSize, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import { SceneLinkCondition, SceneLinkItem, SceneLinkList, SceneLinkSection } from './scene-links.styled';
import { incomingScenes, type SceneLink } from './scene-transitions';

type LinkedScene = { id: string; name: string; condition: string | null };

export type SceneLinksProps = {
  article: ArticleData;
  articles: readonly ArticleListItem[];
  sceneLinks: readonly SceneLink[];
  pathOf: ArticlePathOf;
};

function SceneLinkGroup({
  title,
  scenes,
  emptyText,
  icon,
  pathOf,
}: {
  title: string;
  scenes: readonly LinkedScene[];
  emptyText: string;
  icon?: ReactNode;
  pathOf: ArticlePathOf;
}) {
  return (
    <SceneLinkSection aria-label={title}>
      <Heading level={3} size={HeadingSize.Small}>
        {title}
      </Heading>
      {scenes.length > 0 ? (
        <SceneLinkList>
          {scenes.map((scene) => {
            const path = pathOf({ id: scene.id, category: ArticleCategory.Scene, isCampaignArticle: true });

            return (
              <SceneLinkItem key={scene.id}>
                {scene.condition && <SceneLinkCondition>{scene.condition}</SceneLinkCondition>}
                <span>
                  {icon}
                  {path ? <Link to={path}>{scene.name}</Link> : scene.name}
                </span>
              </SceneLinkItem>
            );
          })}
        </SceneLinkList>
      ) : (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {emptyText}
        </Text>
      )}
    </SceneLinkSection>
  );
}

export function SceneLinks({ article, articles, sceneLinks, pathOf }: SceneLinksProps) {
  const { t } = useLingui();

  return (
    <>
      <SceneLinkGroup
        title={t`Comes from`}
        emptyText={t`No scene leads here. A session can start with it.`}
        scenes={incomingScenes(articles, sceneLinks, article.id).map(({ scene, condition }) => ({
          id: scene.id,
          name: scene.name,
          condition,
        }))}
        pathOf={pathOf}
      />
      <SceneLinkGroup
        title={t`What happens next?`}
        emptyText={t`No next scene yet.`}
        icon={<ArrowRight aria-hidden />}
        scenes={article.transitions.map(({ target, condition }) => ({
          id: target.articleId,
          name: target.name,
          condition: condition ?? null,
        }))}
        pathOf={pathOf}
      />
    </>
  );
}
