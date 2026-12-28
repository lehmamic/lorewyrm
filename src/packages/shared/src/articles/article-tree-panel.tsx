import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';

import { Button, ButtonVariant, ControlSize, Tree, type TreeNode, VisuallyHidden } from '@lorewyrm/design-system';

import { HidePlayedSwitch } from '../played/hide-played-switch';
import { PlayedMark } from '../played/played-mark';
import { ArticleCategory } from './article-category';
import { ArticleCategoryIcon } from './article-category-icon';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';
import { PanelEmpty, PanelNoMatch, PlotCount } from './article-tree-panel.styled';
import { type PlayedCount, playedScenesOf } from './played-scenes';

export type PlayedFilterControl = {
  hidesPlayed: boolean;
  onChange: (hidesPlayed: boolean) => void;
  noMatchText: string;
  showAllLabel: string;
};

export type ArticleTreePanelProps = {
  label: string;
  articles: readonly ArticleListItem[];
  allArticles: readonly ArticleListItem[];
  activeId: string | null;
  canEdit: boolean;
  newLabel: string;
  emptyText: string;
  playedFilter: PlayedFilterControl | null;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onNew: () => void;
};

function PlotProgress({ isPlayed, count }: { isPlayed: boolean; count: PlayedCount }) {
  const { t } = useLingui();
  const { played, total } = count;

  return (
    <>
      {isPlayed && <PlayedMark isCompact />}
      {total > 0 && (
        <>
          {/* In parentheses, as extra information stays out of the name of the item. */}
          <PlotCount aria-hidden>{isPlayed ? `(${played}/${total})` : t`(${played}/${total} played)`}</PlotCount>
          <VisuallyHidden>
            {plural(total, { one: `${played} of # scene played`, other: `${played} of # scenes played` })}
          </VisuallyHidden>
        </>
      )}
    </>
  );
}

function trailingOf(entry: ArticleTreeEntry, allArticles: readonly ArticleListItem[]) {
  const isPlot = entry.category === ArticleCategory.Plot;
  const count = isPlot && entry.isPlayed !== null ? playedScenesOf(allArticles, entry.id) : null;

  return (
    <>
      {count && <PlotProgress isPlayed={entry.isPlayed === true} count={count} />}
      {!isPlot && entry.isPlayed && <PlayedMark isCompact />}
      <ArticleStatusDot status={entry.status} />
    </>
  );
}

function toNodes(
  entries: ArticleTreeEntry[],
  allArticles: readonly ArticleListItem[],
  showStatus: boolean,
): TreeNode[] {
  return entries.map((entry) => ({
    id: entry.id,
    label: entry.name,
    icon: <ArticleCategoryIcon category={entry.category} />,
    trailing: showStatus && trailingOf(entry, allArticles),
    children: entry.children.length > 0 ? toNodes(entry.children, allArticles, showStatus) : undefined,
  }));
}

export function ArticleTreePanel({
  label,
  articles,
  allArticles,
  activeId,
  canEdit,
  newLabel,
  emptyText,
  playedFilter,
  onSelect,
  onMove,
  onNew,
}: ArticleTreePanelProps) {
  const { t } = useLingui();
  const nodes = useMemo(
    () => toNodes(buildArticleTree(articles), allArticles, canEdit),
    [allArticles, articles, canEdit],
  );

  return (
    <>
      {canEdit && (
        <Button
          size={ControlSize.Small}
          variant={ButtonVariant.Primary}
          iconStart={<Plus aria-hidden />}
          onClick={onNew}
        >
          {newLabel}
        </Button>
      )}
      {playedFilter && <HidePlayedSwitch hidesPlayed={playedFilter.hidesPlayed} onChange={playedFilter.onChange} />}
      {nodes.length === 0 && playedFilter?.hidesPlayed ? (
        <PanelNoMatch>
          <PanelEmpty>{playedFilter.noMatchText}</PanelEmpty>
          <Button size={ControlSize.Small} onClick={() => playedFilter.onChange(false)}>
            {playedFilter.showAllLabel}
          </Button>
        </PanelNoMatch>
      ) : nodes.length > 0 ? (
        <Tree
          nodes={nodes}
          label={label}
          activeId={activeId}
          onSelect={onSelect}
          onMove={canEdit ? onMove : undefined}
          moveAnnouncement={(name, position, count) => t`${name} moved to position ${position} of ${count}`}
        />
      ) : (
        <PanelEmpty>{emptyText}</PanelEmpty>
      )}
    </>
  );
}
