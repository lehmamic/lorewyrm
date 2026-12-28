import { useLingui } from '@lingui/react/macro';
import { useId, useRef } from 'react';

import { Alert, Button, ControlSize, Switch, Text, TextColor } from '@lorewyrm/design-system';

import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import type { ArticleListItem } from './article-list-item';
import { PlayedControl } from './article-played-control.styled';
import { playedScenesOf } from './played-scenes';
import { plotOfScene } from './scene-transitions';
import type { ArticlePlayedChange } from './use-article-played-change';

type ArticlePlayedControlProps = ArticlePlayedChange & {
  article: ArticleData;
  articles: readonly ArticleListItem[];
};

export function ArticlePlayedControl({ article, articles, change, isProcessing }: ArticlePlayedControlProps) {
  const { t } = useLingui();
  const hintId = useId();
  const switchRef = useRef<HTMLButtonElement>(null);
  const plot = article.category === ArticleCategory.Plot ? article : plotOfScene(articles, article.id);
  const count = plot?.isPlayed === false ? playedScenesOf(articles, plot.id) : null;
  const isPlotDone = count !== null && count.total > 0 && count.played === count.total;

  const markPlot = async (id: string) => {
    await change(id, true);
    switchRef.current?.focus();
  };

  const suggestion = () => {
    if (!plot || !isPlotDone) {
      return null;
    }
    const { id, name } = plot;

    return (
      <Alert title={t`All scenes of ${name} are played.`}>
        <span>
          <Button size={ControlSize.Small} disabled={isProcessing} onClick={() => void markPlot(id)}>
            {t`Mark plot as played`}
          </Button>
        </span>
      </Alert>
    );
  };

  return (
    <PlayedControl role="group" aria-label={t`Played`} aria-describedby={hintId}>
      <Switch
        ref={switchRef}
        size={ControlSize.Small}
        label={t`Played`}
        aria-describedby={hintId}
        checked={article.isPlayed === true}
        onCheckedChange={(checked) => {
          if (!isProcessing) {
            void change(article.id, checked);
          }
        }}
      />
      <Text id={hintId} color={TextColor.Muted}>
        {t`Only game masters see this. It changes nothing for the players.`}
      </Text>
      {suggestion()}
    </PlayedControl>
  );
}
