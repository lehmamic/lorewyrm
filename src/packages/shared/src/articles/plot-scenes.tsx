import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useMemo } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button, ControlSize, Heading, HeadingSize, Skeleton, Text, TextColor } from '@lorewyrm/design-system';

import { PlayedMark } from '../played/played-mark';
import { usePlayedFilter } from '../played/use-played-filter';
import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import type { ArticlePathOf } from './article-links';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import { playedScenesOf, withoutPlayed } from './played-scenes';
import {
  ArticleRow,
  ArticleRowName,
  ArticleRows,
  ArticleRowSummary,
  HiddenRows,
  PlotSection,
  PlotSectionHeader,
  PlotSectionTitle,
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

type ArticleListProps = {
  articles: readonly ArticleListItem[];
  pathOf: ArticlePathOf;
  noteOf?: (article: ArticleListItem) => ReactNode;
};

function ArticleList({ articles, pathOf, noteOf }: ArticleListProps) {
  return (
    <ArticleRows>
      {articles.map((article) => {
        const path = pathOf(article);

        return (
          <ArticleRow key={article.id}>
            <ArticleStatusDot status={article.status} />
            <ArticleRowName>{path ? <Link to={path}>{article.name}</Link> : article.name}</ArticleRowName>
            {article.isPlayed && <PlayedMark />}
            {noteOf?.(article)}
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
  const { hidesPlayed, setHidesPlayed } = usePlayedFilter();
  const isTracked = plot.isPlayed != null;
  const isFiltering = isTracked && hidesPlayed;
  const unplayed = useMemo(() => new Set(withoutPlayed(articles).map(({ id }) => id)), [articles]);
  const shownScenes = isFiltering ? scenes.filter(({ id }) => unplayed.has(id)) : scenes;
  const shownSidePlots = isFiltering ? sidePlots.filter(({ id }) => unplayed.has(id)) : sidePlots;
  const { played: playedCount, total: sceneCount } = playedScenesOf(articles, plot.id);

  const sidePlotCount = ({ id }: ArticleListItem) => {
    const { played, total } = playedScenesOf(articles, id);

    return isTracked && total > 0 && <ArticleRowSummary>{t`${played} of ${total} played`}</ArticleRowSummary>;
  };
  const allHidden = (text: string, showLabel: string) => (
    <HiddenRows>
      <Text color={TextColor.Muted}>{text}</Text>
      <Button size={ControlSize.Small} onClick={() => setHidesPlayed(false)}>
        {showLabel}
      </Button>
    </HiddenRows>
  );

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
          <PlotSectionTitle>
            <Heading level={2} size={HeadingSize.Medium} id="plot-scenes-heading">
              {t`Scenes`}
            </Heading>
            {isTracked && sceneCount > 0 && (
              <Text color={TextColor.Muted}>{t`${playedCount} of ${sceneCount} played`}</Text>
            )}
          </PlotSectionTitle>
          {plot.viewerCanEdit && (
            <Button size={ControlSize.Small} iconStart={<Plus aria-hidden />} onClick={onCreateScene}>
              {t`New scene`}
            </Button>
          )}
        </PlotSectionHeader>
        {scenes.length === 0 ? (
          <Text color={TextColor.Muted}>{t`This plot has no scenes of its own yet.`}</Text>
        ) : shownScenes.length > 0 ? (
          <ArticleList articles={shownScenes} pathOf={pathOf} />
        ) : (
          allHidden(t`All scenes of this plot have been played.`, t`Show all scenes`)
        )}
      </PlotSection>
      {sidePlots.length > 0 && (
        <PlotSection aria-labelledby="side-plots-heading">
          <Heading level={2} size={HeadingSize.Medium} id="side-plots-heading">
            {t`Side plots`}
          </Heading>
          {shownSidePlots.length > 0 ? (
            <ArticleList articles={shownSidePlots} pathOf={pathOf} noteOf={sidePlotCount} />
          ) : (
            allHidden(t`All side plots have been played.`, t`Show all side plots`)
          )}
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
