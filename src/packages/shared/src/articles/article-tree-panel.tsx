import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  Tooltip,
  Tree,
  type TreeNode,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { HidePlayedSwitch } from '../played/hide-played-switch';
import { ArticleCategory } from './article-category';
import { ArticleCategoryIcon } from './article-category-icon';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import type { ArticleStatusFilter } from './article-status-filter';
import { ArticleStatusFilterSelect } from './article-status-filter-select';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';
import { PanelEmpty, PanelNoMatch, PlayedText } from './article-tree-panel.styled';
import { type PlayedCount, playedScenesOf } from './played-scenes';

export type PlayedFilterControl = {
  hidesPlayed: boolean;
  onChange: (hidesPlayed: boolean) => void;
};

export type NoMatch = {
  text: string;
  showAllLabel: string;
  onShowAll: () => void;
};

export type ArticleTreePanelProps = {
  label: string;
  articles: readonly ArticleListItem[];
  allArticles: readonly ArticleListItem[];
  mutedIds: ReadonlySet<string>;
  statusFilter: ArticleStatusFilter | null;
  onStatusFilterChange: (filter: ArticleStatusFilter) => void;
  activeId: string | null;
  canEdit: boolean;
  newLabel: string;
  emptyText: string;
  playedFilter: PlayedFilterControl | null;
  noMatch: NoMatch | null;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onNew: () => void;
};

// In parentheses, as extra information stays out of the name of the item.
function PlayedNote({ isPlayed, count }: { isPlayed: boolean; count: PlayedCount | null }) {
  const { t } = useLingui();

  if (!count?.total) {
    return isPlayed && <PlayedText>{t`(played)`}</PlayedText>;
  }
  const { played, total } = count;
  const scenes = plural(total, { one: `${played} of # scene played`, other: `${played} of # scenes played` });

  return (
    <Tooltip content={scenes}>
      <span>
        <PlayedText aria-hidden>{isPlayed ? t`(played, ${played}/${total})` : `(${played}/${total})`}</PlayedText>
        <VisuallyHidden>
          {isPlayed && `${t`Played`}, `}
          {scenes}
        </VisuallyHidden>
      </span>
    </Tooltip>
  );
}

function trailingOf(entry: ArticleTreeEntry, allArticles: readonly ArticleListItem[]) {
  const isPlot = entry.category === ArticleCategory.Plot;

  return (
    <>
      {entry.isPlayed !== null && (
        <PlayedNote isPlayed={entry.isPlayed} count={isPlot ? playedScenesOf(allArticles, entry.id) : null} />
      )}
      <ArticleStatusDot status={entry.status} />
    </>
  );
}

function toNodes(
  entries: ArticleTreeEntry[],
  allArticles: readonly ArticleListItem[],
  showStatus: boolean,
  mutedIds: ReadonlySet<string>,
): TreeNode[] {
  return entries.map((entry) => ({
    id: entry.id,
    label: entry.name,
    isMuted: mutedIds.has(entry.id),
    icon: <ArticleCategoryIcon category={entry.category} />,
    trailing: showStatus && trailingOf(entry, allArticles),
    children: entry.children.length > 0 ? toNodes(entry.children, allArticles, showStatus, mutedIds) : undefined,
  }));
}

export function ArticleTreePanel({
  label,
  articles,
  allArticles,
  mutedIds,
  statusFilter,
  onStatusFilterChange,
  activeId,
  canEdit,
  newLabel,
  emptyText,
  playedFilter,
  noMatch,
  onSelect,
  onMove,
  onNew,
}: ArticleTreePanelProps) {
  const { t } = useLingui();
  const nodes = useMemo(
    () => toNodes(buildArticleTree(articles), allArticles, canEdit, mutedIds),
    [allArticles, articles, canEdit, mutedIds],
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
      {statusFilter && <ArticleStatusFilterSelect value={statusFilter} onValueChange={onStatusFilterChange} />}
      {playedFilter && <HidePlayedSwitch hidesPlayed={playedFilter.hidesPlayed} onChange={playedFilter.onChange} />}
      {nodes.length === 0 && noMatch ? (
        <PanelNoMatch>
          <PanelEmpty>{noMatch.text}</PanelEmpty>
          <Button size={ControlSize.Small} onClick={noMatch.onShowAll}>
            {noMatch.showAllLabel}
          </Button>
        </PanelNoMatch>
      ) : nodes.length > 0 ? (
        <Tree
          key={statusFilter}
          nodes={nodes}
          label={label}
          expansionLabels={{ expandAll: t`Expand all`, collapseAll: t`Collapse all` }}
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
