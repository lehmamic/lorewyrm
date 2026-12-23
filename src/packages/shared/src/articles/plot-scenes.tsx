import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { lazy, Suspense, useMemo } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button, ControlSize, Heading, HeadingSize, Skeleton, Text, TextColor } from '@lorewyrm/design-system';

import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import {
  ArticleRow,
  ArticleRowName,
  ArticleRows,
  ArticleRowSummary,
  PlotSection,
  PlotSectionHeader,
} from './plot-scenes.styled';
import { plotScenes, type SceneLink } from './scene-transitions';
import type { ChangeTransitions, RestoreTransition } from './use-scene-links';

const SceneGraph = lazy(() => import('./scene-graph').then((module) => ({ default: module.SceneGraph })));

export type PlotScenesProps = {
  plot: ArticleData;
  articles: readonly ArticleListItem[];
  sceneLinks: readonly SceneLink[];
  pathOf: ArticlePathOf;
  onCreateScene: () => void;
  onChangeTransitions: ChangeTransitions;
  onRestoreTransition: RestoreTransition;
};

function ArticleList({ articles, pathOf }: { articles: readonly ArticleListItem[]; pathOf: ArticlePathOf }) {
  return (
    <ArticleRows>
      {articles.map((article) => {
        const path = pathOf(article);

        return (
          <ArticleRow key={article.id}>
            <ArticleStatusDot status={article.status} />
            <ArticleRowName>{path ? <Link to={path}>{article.name}</Link> : article.name}</ArticleRowName>
            {article.summary && <ArticleRowSummary>{article.summary}</ArticleRowSummary>}
          </ArticleRow>
        );
      })}
    </ArticleRows>
  );
}

export function PlotScenes({
  plot,
  articles,
  sceneLinks,
  pathOf,
  onCreateScene,
  onChangeTransitions,
  onRestoreTransition,
}: PlotScenesProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { scenes, sidePlots, allScenes } = useMemo(() => plotScenes(articles, plot.id), [articles, plot.id]);

  const open = (id: string) => {
    const path = pathOf({ id, category: ArticleCategory.Scene, isCampaignArticle: true });
    if (path) {
      void navigate(path);
    }
  };

  return (
    <>
      <PlotSection aria-labelledby="plot-scenes-heading">
        <PlotSectionHeader>
          <Heading level={2} size={HeadingSize.Medium} id="plot-scenes-heading">
            {t`Scenes`}
          </Heading>
          {plot.viewerCanEdit && (
            <Button size={ControlSize.Small} iconStart={<Plus aria-hidden />} onClick={onCreateScene}>
              {t`New scene`}
            </Button>
          )}
        </PlotSectionHeader>
        {scenes.length > 0 ? (
          <ArticleList articles={scenes} pathOf={pathOf} />
        ) : (
          <Text color={TextColor.Muted}>{t`This plot has no scenes of its own yet.`}</Text>
        )}
      </PlotSection>
      {sidePlots.length > 0 && (
        <PlotSection aria-labelledby="side-plots-heading">
          <Heading level={2} size={HeadingSize.Medium} id="side-plots-heading">
            {t`Side plots`}
          </Heading>
          <ArticleList articles={sidePlots} pathOf={pathOf} />
        </PlotSection>
      )}
      {allScenes.length > 0 && (
        <PlotSection aria-labelledby="scene-graph-heading">
          <Heading level={2} size={HeadingSize.Medium} id="scene-graph-heading">
            {t`Scene graph`}
          </Heading>
          <Suspense fallback={<Skeleton height="60vh" />}>
            <SceneGraph
              plotName={plot.name}
              scenes={allScenes}
              articles={articles}
              sceneLinks={sceneLinks}
              canEdit={plot.viewerCanEdit}
              onOpen={open}
              onChangeTransitions={onChangeTransitions}
              onRestoreTransition={onRestoreTransition}
            />
          </Suspense>
        </PlotSection>
      )}
    </>
  );
}
