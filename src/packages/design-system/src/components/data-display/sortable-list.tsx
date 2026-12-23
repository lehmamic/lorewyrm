import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { type DragEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import { VisuallyHidden } from '../core/visually-hidden';
import {
  SortableActions,
  SortableContent,
  SortableHandle,
  SortableListRoot,
  SortableRow,
} from './sortable-list.styled';

export type SortableListItem = {
  id: string;
  label: string;
  content: ReactNode;
};

export type SortableListProps = {
  items: readonly SortableListItem[];
  label: string;
  onMove: (id: string, toIndex: number) => void;
  moveUpLabel: (label: string) => string;
  moveDownLabel: (label: string) => string;
  moveAnnouncement: (label: string, position: number, count: number) => string;
  className?: string;
};

const DropEdge = {
  Before: 'before' as DropEdge,
  After: 'after' as DropEdge,
};
type DropEdge = 'before' | 'after';

type DropTarget = { id: string; edge: DropEdge };
type MoveButtons = { up: HTMLButtonElement | null; down: HTMLButtonElement | null };

const dragType = 'application/x-dm-tool-sortable-item';

function edgeAt(event: DragEvent<HTMLElement>): DropEdge {
  const { top, height } = event.currentTarget.getBoundingClientRect();

  return event.clientY < top + height / 2 ? DropEdge.Before : DropEdge.After;
}

export function SortableList({
  items,
  label,
  onMove,
  moveUpLabel,
  moveDownLabel,
  moveAnnouncement,
  className,
}: SortableListProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const buttons = useRef(new Map<string, MoveButtons>());
  const pendingFocus = useRef<{ id: string; direction: keyof MoveButtons } | null>(null);

  useLayoutEffect(() => {
    if (!pendingFocus.current) {
      return;
    }

    const { id, direction } = pendingFocus.current;
    const { up, down } = buttons.current.get(id) ?? {};
    const [wanted, other] = direction === 'up' ? [up, down] : [down, up];
    pendingFocus.current = null;
    (wanted?.disabled ? other : wanted)?.focus();
  });

  const move = (item: SortableListItem, toIndex: number) => {
    onMove(item.id, toIndex);
    setAnnouncement(moveAnnouncement(item.label, toIndex + 1, items.length));
  };

  const step = (item: SortableListItem, index: number, direction: keyof MoveButtons) => {
    pendingFocus.current = { id: item.id, direction };
    move(item, direction === 'up' ? index - 1 : index + 1);
  };

  const keepButton = (id: string, direction: keyof MoveButtons) => (element: HTMLButtonElement | null) => {
    buttons.current.set(id, { up: null, down: null, ...buttons.current.get(id), [direction]: element });
  };

  const endDrag = () => {
    setDraggedId(null);
    setDropTarget(null);
  };

  const handleDragStart = (event: DragEvent<HTMLElement>, id: string) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(dragType, id);
    const row = event.currentTarget.closest('li');
    if (row) {
      event.dataTransfer.setDragImage(row, 0, 0);
    }
    setDraggedId(id);
  };

  const handleDragOver = (event: DragEvent<HTMLElement>, id: string) => {
    if (draggedId === null || draggedId === id) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const edge = edgeAt(event);
    if (dropTarget?.id !== id || dropTarget.edge !== edge) {
      setDropTarget({ id, edge });
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>, index: number) => {
    const from = items.findIndex(({ id }) => id === draggedId);
    endDrag();
    if (from < 0 || from === index) {
      return;
    }

    event.preventDefault();
    const insertAt = edgeAt(event) === DropEdge.After ? index + 1 : index;
    const toIndex = from < insertAt ? insertAt - 1 : insertAt;
    if (toIndex !== from) {
      move(items[from], toIndex);
    }
  };

  return (
    <div className={className}>
      <SortableListRoot aria-label={label}>
        {items.map((item, index) => (
          <SortableRow
            key={item.id}
            data-dragging={draggedId === item.id}
            data-drop={dropTarget?.id === item.id ? dropTarget.edge : undefined}
            onDragOver={(event) => handleDragOver(event, item.id)}
            onDragLeave={() => setDropTarget((current) => (current?.id === item.id ? null : current))}
            onDrop={(event) => handleDrop(event, index)}
          >
            <SortableHandle
              aria-hidden
              data-sortable-handle
              draggable
              onDragStart={(event) => handleDragStart(event, item.id)}
              onDragEnd={endDrag}
            >
              <GripVertical />
            </SortableHandle>
            <SortableContent>{item.content}</SortableContent>
            <SortableActions>
              <IconButton
                ref={keepButton(item.id, 'up')}
                size={ControlSize.Small}
                label={moveUpLabel(item.label)}
                icon={<ArrowUp aria-hidden />}
                disabled={index === 0}
                onClick={() => step(item, index, 'up')}
              />
              <IconButton
                ref={keepButton(item.id, 'down')}
                size={ControlSize.Small}
                label={moveDownLabel(item.label)}
                icon={<ArrowDown aria-hidden />}
                disabled={index === items.length - 1}
                onClick={() => step(item, index, 'down')}
              />
            </SortableActions>
          </SortableRow>
        ))}
      </SortableListRoot>
      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
    </div>
  );
}
