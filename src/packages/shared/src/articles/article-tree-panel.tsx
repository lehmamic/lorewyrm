import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';

import { Button, ButtonVariant, ControlSize, Text, TextColor, Tree, type TreeNode } from '@lorewyrm/design-system';

import { ListNoMatch } from '../lists/list-controls.styled';
import { ArticleCategoryIcon } from './article-category-icon';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import { ArticleStatusFilter } from './article-status-filter';
import { ArticleStatusFilterSelect } from './article-status-filter-select';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';
import { PanelEmpty } from './article-tree-panel.styled';

export type ArticleTreePanelProps = {
  label: string;
  articles: readonly ArticleListItem[];
  mutedIds: ReadonlySet<string>;
  hasArticles: boolean;
  statusFilter: ArticleStatusFilter;
  onStatusFilterChange: (filter: ArticleStatusFilter) => void;
  activeId: string | null;
  canEdit: boolean;
  newLabel: string;
  emptyText: string;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onNew: () => void;
};

function toNodes(entries: ArticleTreeEntry[], showStatus: boolean, mutedIds: ReadonlySet<string>): TreeNode[] {
  return entries.map((entry) => ({
    id: entry.id,
    label: entry.name,
    isMuted: mutedIds.has(entry.id),
    icon: <ArticleCategoryIcon category={entry.category} />,
    trailing: showStatus && <ArticleStatusDot status={entry.status} />,
    children: entry.children.length > 0 ? toNodes(entry.children, showStatus, mutedIds) : undefined,
  }));
}

export function ArticleTreePanel({
  label,
  articles,
  mutedIds,
  hasArticles,
  statusFilter,
  onStatusFilterChange,
  activeId,
  canEdit,
  newLabel,
  emptyText,
  onSelect,
  onMove,
  onNew,
}: ArticleTreePanelProps) {
  const { t } = useLingui();
  const nodes = useMemo(() => toNodes(buildArticleTree(articles), canEdit, mutedIds), [articles, canEdit, mutedIds]);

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
      {canEdit && hasArticles && (
        <ArticleStatusFilterSelect value={statusFilter} onValueChange={onStatusFilterChange} />
      )}
      {nodes.length > 0 && (
        <Tree
          key={statusFilter}
          nodes={nodes}
          label={label}
          activeId={activeId}
          onSelect={onSelect}
          onMove={canEdit ? onMove : undefined}
          moveAnnouncement={(name, position, count) => t`${name} moved to position ${position} of ${count}`}
        />
      )}
      {!hasArticles && <PanelEmpty>{emptyText}</PanelEmpty>}
      {hasArticles && nodes.length === 0 && (
        <ListNoMatch>
          <Text color={TextColor.Muted}>{t`No article matches.`}</Text>
          <Button size={ControlSize.Small} onClick={() => onStatusFilterChange(ArticleStatusFilter.All)}>
            {t`Show all articles`}
          </Button>
        </ListNoMatch>
      )}
    </>
  );
}
