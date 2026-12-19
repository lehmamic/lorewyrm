import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';

import { Button, ButtonVariant, ControlSize, Tree, type TreeNode } from '@dm-tool/design-system';

import { ArticleCategoryIcon } from './article-category-icon';
import type { ArticleListItem } from './article-list-item';
import { ArticleStatusDot } from './article-status-dot';
import { type ArticleTreeEntry, buildArticleTree } from './article-tree';
import { PanelEmpty } from './article-tree-panel.styled';
import { ReleasedMarker } from './released-marker';
import { TreeMarkers } from './released-marker.styled';

export type ArticleTreePanelProps = {
  label: string;
  articles: readonly ArticleListItem[];
  activeId: string | null;
  canEdit: boolean;
  newLabel: string;
  emptyText: string;
  onSelect: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onNew: () => void;
};

function toNodes(entries: ArticleTreeEntry[]): TreeNode[] {
  return entries.map((entry) => ({
    id: entry.id,
    label: entry.name,
    icon: <ArticleCategoryIcon category={entry.category} />,
    trailing: (
      <TreeMarkers>
        {entry.isReleased && <ReleasedMarker />}
        <ArticleStatusDot status={entry.status} />
      </TreeMarkers>
    ),
    children: entry.children.length > 0 ? toNodes(entry.children) : undefined,
  }));
}

export function ArticleTreePanel({
  label,
  articles,
  activeId,
  canEdit,
  newLabel,
  emptyText,
  onSelect,
  onMove,
  onNew,
}: ArticleTreePanelProps) {
  const { t } = useLingui();
  const nodes = useMemo(() => toNodes(buildArticleTree(articles)), [articles]);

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
      {nodes.length > 0 ? (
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
