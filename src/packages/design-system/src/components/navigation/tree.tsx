import { ChevronRight, ChevronsDownUp, ChevronsUpDown, GripVertical } from 'lucide-react';
import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { IconButton } from '../core/icon-button';
import { VisuallyHidden } from '../core/visually-hidden';
import {
  TreeActions,
  TreeGroup,
  TreeHandle,
  TreeIcon,
  TreeItemRoot,
  TreeLabel,
  TreeList,
  TreeRoot,
  TreeRow,
  TreeToggle,
  TreeTrailing,
} from './tree.styled';
import { TreeDropPosition } from './tree-drop-position';
import type { TreeNode } from './tree-node';

export type TreeProps = {
  nodes: TreeNode[];
  label: string;
  activeId?: string | null;
  onSelect?: (id: string) => void;
  onMove?: (id: string, toIndex: number) => void;
  moveAnnouncement?: (label: string, position: number, count: number) => string;
  defaultExpandedIds?: string[];
  expansionLabels?: { expandAll: string; collapseAll: string };
  className?: string;
};

type Placement = {
  node: TreeNode;
  level: number;
  parentId: string | null;
  siblings: TreeNode[];
  index: number;
};

type DropTarget = {
  id: string;
  position: TreeDropPosition;
};

const dragType = 'application/x-dm-tool-tree-item';

function collectParents(nodes: TreeNode[], into: string[] = []): string[] {
  for (const node of nodes) {
    if (node.children?.length) {
      into.push(node.id);
      collectParents(node.children, into);
    }
  }

  return into;
}

function place(nodes: TreeNode[], level = 1, parentId: string | null = null, into = new Map<string, Placement>()) {
  nodes.forEach((node, index) => {
    into.set(node.id, { node, level, parentId, siblings: nodes, index });
    if (node.children?.length) {
      place(node.children, level + 1, node.id, into);
    }
  });

  return into;
}

function visibleIds(nodes: TreeNode[], expanded: ReadonlySet<string>, into: string[] = []): string[] {
  for (const node of nodes) {
    into.push(node.id);
    if (node.children?.length && expanded.has(node.id)) {
      visibleIds(node.children, expanded, into);
    }
  }

  return into;
}

function targetIndex(from: number, to: number, position: TreeDropPosition): number {
  const insertAt = position === TreeDropPosition.After ? to + 1 : to;

  return from < insertAt ? insertAt - 1 : insertAt;
}

export function Tree({
  nodes,
  label,
  activeId,
  onSelect,
  onMove,
  moveAnnouncement,
  defaultExpandedIds,
  expansionLabels,
  className,
}: TreeProps) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(defaultExpandedIds ?? collectParents(nodes)),
  );
  const [parents, setParents] = useState(() => collectParents(nodes));
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const items = useRef(new Map<string, HTMLLIElement>());
  const descriptionPrefix = useId();
  const pendingFocus = useRef<string | null>(null);

  const currentParents = useMemo(() => collectParents(nodes), [nodes]);
  if (currentParents.join() !== parents.join()) {
    setParents(currentParents);
    if (!defaultExpandedIds) {
      const added = currentParents.filter((id) => !parents.includes(id));
      setExpanded((current) => new Set([...current, ...added]));
    }
  }

  const placements = useMemo(() => place(nodes), [nodes]);
  const visible = useMemo(() => visibleIds(nodes, expanded), [nodes, expanded]);
  const tabStop =
    focusedId && visible.includes(focusedId)
      ? focusedId
      : activeId && visible.includes(activeId)
        ? activeId
        : (visible[0] ?? null);
  const sortable = onMove !== undefined;
  const allExpanded = currentParents.every((id) => expanded.has(id));
  const openRoot = nodes.some((node) => node.children?.length && expanded.has(node.id));

  useLayoutEffect(() => {
    if (pendingFocus.current) {
      items.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  const focus = (id: string) => {
    setFocusedId(id);
    pendingFocus.current = id;
    items.current.get(id)?.focus();
  };

  const toggle = (id: string, open?: boolean) =>
    setExpanded((current) => {
      const next = new Set(current);
      const shouldOpen = open ?? !next.has(id);
      if (shouldOpen) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });

  const expandAll = () => {
    if (!allExpanded) {
      setExpanded(new Set(currentParents));
    }
  };

  const collapseAll = () => {
    if (openRoot) {
      setExpanded(new Set());
      focus(nodes.find((node) => node.children?.length)!.id);
    }
  };

  const move = (id: string, toIndex: number) => {
    const placement = placements.get(id);
    if (!onMove || !placement || toIndex === placement.index) {
      return;
    }

    onMove(id, toIndex);
    pendingFocus.current = id;
    setFocusedId(id);
    if (moveAnnouncement) {
      setAnnouncement(moveAnnouncement(placement.node.label, toIndex + 1, placement.siblings.length));
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLLIElement>, id: string) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    const placement = placements.get(id);
    if (!placement) {
      return;
    }

    const position = visible.indexOf(id);
    const hasChildren = Boolean(placement.node.children?.length);
    const isExpanded = expanded.has(id);

    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      if (!sortable) {
        return;
      }
      event.preventDefault();
      const next = placement.index + (event.key === 'ArrowUp' ? -1 : 1);
      if (next >= 0 && next < placement.siblings.length) {
        move(id, next);
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (position < visible.length - 1) {
          focus(visible[position + 1]);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (position > 0) {
          focus(visible[position - 1]);
        }
        break;
      case 'ArrowRight':
        event.preventDefault();
        if (hasChildren && !isExpanded) {
          toggle(id, true);
        } else if (hasChildren) {
          focus(placement.node.children![0].id);
        }
        break;
      case 'ArrowLeft':
        event.preventDefault();
        if (hasChildren && isExpanded) {
          toggle(id, false);
        } else if (placement.parentId) {
          focus(placement.parentId);
        }
        break;
      case 'Home':
        event.preventDefault();
        if (visible.length > 0) {
          focus(visible[0]);
        }
        break;
      case 'End':
        event.preventDefault();
        if (visible.length > 0) {
          focus(visible[visible.length - 1]);
        }
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        onSelect?.(id);
        break;
    }
  };

  const isSibling = (id: string) =>
    draggedId !== null && id !== draggedId && placements.get(id)?.parentId === placements.get(draggedId)?.parentId;

  const dropPosition = (event: DragEvent<HTMLDivElement>): TreeDropPosition => {
    const rect = event.currentTarget.getBoundingClientRect();

    return event.clientY < rect.top + rect.height / 2 ? TreeDropPosition.Before : TreeDropPosition.After;
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>, id: string) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(dragType, id);
    setDraggedId(id);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>, id: string) => {
    if (!isSibling(id)) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const position = dropPosition(event);
    if (dropTarget?.id !== id || dropTarget.position !== position) {
      setDropTarget({ id, position });
    }
  };

  const endDrag = () => {
    setDraggedId(null);
    setDropTarget(null);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, id: string) => {
    if (!draggedId || !isSibling(id)) {
      endDrag();
      return;
    }

    event.preventDefault();
    const from = placements.get(draggedId)!.index;
    const to = placements.get(id)!.index;
    const moved = draggedId;
    endDrag();
    move(moved, targetIndex(from, to, dropPosition(event)));
  };

  const renderNodes = (list: TreeNode[], level: number) =>
    list.map((node) => {
      const hasChildren = Boolean(node.children?.length);
      const isExpanded = hasChildren && expanded.has(node.id);
      const active = node.id === activeId;
      const trailingId = node.trailing ? `${descriptionPrefix}-${node.id}` : undefined;

      return (
        <TreeItemRoot
          key={node.id}
          ref={(element) => {
            if (element) {
              items.current.set(node.id, element);
            } else {
              items.current.delete(node.id);
            }
          }}
          role="treeitem"
          aria-level={level}
          aria-expanded={hasChildren ? isExpanded : undefined}
          aria-selected={active}
          aria-label={node.label}
          aria-describedby={trailingId}
          tabIndex={node.id === tabStop ? 0 : -1}
          onFocus={(event) => {
            if (event.target === event.currentTarget) {
              setFocusedId(node.id);
            }
          }}
          onKeyDown={(event) => handleKeyDown(event, node.id)}
        >
          <TreeRow
            data-tree-row
            $level={level}
            data-active={active}
            data-dragging={draggedId === node.id}
            data-drop={dropTarget?.id === node.id ? dropTarget.position : undefined}
            draggable={sortable}
            onClick={() => {
              setFocusedId(node.id);
              onSelect?.(node.id);
            }}
            onDragStart={sortable ? (event) => handleDragStart(event, node.id) : undefined}
            onDragOver={sortable ? (event) => handleDragOver(event, node.id) : undefined}
            onDragLeave={() => {
              if (dropTarget?.id === node.id) {
                setDropTarget(null);
              }
            }}
            onDrop={sortable ? (event) => handleDrop(event, node.id) : undefined}
            onDragEnd={endDrag}
          >
            <TreeToggle
              aria-hidden
              data-expanded={isExpanded}
              onClick={(event: MouseEvent) => {
                if (hasChildren) {
                  event.stopPropagation();
                  toggle(node.id);
                }
              }}
            >
              {hasChildren && <ChevronRight data-testid={`tree-toggle-${node.id}`} />}
            </TreeToggle>
            {node.icon && <TreeIcon aria-hidden>{node.icon}</TreeIcon>}
            <TreeLabel data-muted={node.isMuted || undefined}>{node.label}</TreeLabel>
            {node.trailing !== undefined && <TreeTrailing id={trailingId}>{node.trailing}</TreeTrailing>}
            {sortable && (
              <TreeHandle aria-hidden data-tree-handle>
                <GripVertical />
              </TreeHandle>
            )}
          </TreeRow>
          {isExpanded && <TreeGroup role="group">{renderNodes(node.children!, level + 1)}</TreeGroup>}
        </TreeItemRoot>
      );
    });

  return (
    <TreeRoot className={className}>
      {expansionLabels && currentParents.length > 0 && (
        <TreeActions>
          <IconButton
            label={expansionLabels.expandAll}
            icon={<ChevronsUpDown aria-hidden />}
            aria-disabled={allExpanded || undefined}
            onClick={expandAll}
          />
          <IconButton
            label={expansionLabels.collapseAll}
            icon={<ChevronsDownUp aria-hidden />}
            aria-disabled={!openRoot || undefined}
            onClick={collapseAll}
          />
        </TreeActions>
      )}
      <TreeList role="tree" aria-label={label}>
        {renderNodes(nodes, 1)}
      </TreeList>
      {sortable && <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>}
    </TreeRoot>
  );
}
