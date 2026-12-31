import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, GripVertical } from 'lucide-react';
import { Slot } from 'radix-ui';
import {
  createContext,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { usePortalContainer } from '../../theme/portal-container';
import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import { VisuallyHidden } from '../core/visually-hidden';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../overlays/dropdown-menu';
import { ReorderDropLine, ReorderGrip, ReorderRoot, ReorderTag } from './reorder.styled';

const dragThreshold = 4;
const scrollEdge = 48;
const scrollStep = 12;
const landedTime = 1000;
const tagOffset = 14;
const tagLift = 20;
const tagEdge = 8;

type Tag = { label: string; note?: string };
type Dragging = { kind: 'dragging'; id: string; tag: Tag; x: number; y: number; lineTop: number | null };
type State = { kind: 'idle' } | Dragging | { kind: 'landed'; id: string };

const idle: State = { kind: 'idle' };

type List = {
  root: () => HTMLDivElement | null;
  drag: (dragging: Omit<Dragging, 'kind'>) => void;
  release: () => void;
  land: (id: string) => void;
  announce: (text: string) => void;
};

type ItemPhase = { id: string; phase: 'dragged' | 'landed' };

const ListContext = createContext<List | null>(null);
// Why: separate from the list and memoised, so that rows do not render on every move of the pointer.
const PhaseContext = createContext<ItemPhase | null>(null);

export type ReorderListProps = { children: ReactNode; className?: string };

// Why: every ReorderItem with the same id belongs to one item, so an item can take several rows of a table.
export function ReorderList({ children, className }: ReorderListProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>(idle);
  const [announcement, setAnnouncement] = useState('');
  const [list] = useState<List>(() => ({
    root: () => ref.current,
    drag: (dragging) => setState({ kind: 'dragging', ...dragging }),
    release: () => setState((current) => (current.kind === 'dragging' ? idle : current)),
    land: (id) => setState({ kind: 'landed', id }),
    announce: setAnnouncement,
  }));

  useEffect(() => {
    if (state.kind !== 'landed') {
      return;
    }
    const timer = setTimeout(() => setState(idle), landedTime);
    return () => clearTimeout(timer);
  }, [state]);

  const id = state.kind === 'idle' ? null : state.id;
  const kind = state.kind;
  const phase = useMemo<ItemPhase | null>(
    () => (id === null ? null : { id, phase: kind === 'dragging' ? 'dragged' : 'landed' }),
    [id, kind],
  );

  return (
    <ListContext.Provider value={list}>
      <PhaseContext.Provider value={phase}>
        <ReorderRoot ref={ref} className={className}>
          {children}
          {state.kind === 'dragging' && state.lineTop !== null && (
            <ReorderDropLine data-reorder-line $top={state.lineTop} />
          )}
          <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
        </ReorderRoot>
        {state.kind === 'dragging' && <DragTag {...state} />}
      </PhaseContext.Provider>
    </ListContext.Provider>
  );
}

function DragTag({ tag: { label, note }, x, y }: Dragging) {
  const ref = useRef<HTMLDivElement>(null);
  const container = usePortalContainer() ?? document.body;

  useLayoutEffect(() => {
    const tag = ref.current!;
    const left = Math.min(x + tagOffset, document.documentElement.clientWidth - tag.offsetWidth - tagEdge);
    tag.style.left = `${Math.max(tagEdge, left)}px`;
    tag.style.top = `${Math.max(tagEdge, y - tagLift)}px`;
  });

  return createPortal(
    <ReorderTag ref={ref} data-reorder-tag aria-hidden>
      <span>{label}</span>
      {note && <small>{note}</small>}
    </ReorderTag>,
    container,
  );
}

export type ReorderItemProps = { id?: string; children: ReactElement };

// Marks its child, for example a row, as a part of the item with this id.
export function ReorderItem({ id, children }: ReorderItemProps) {
  const item = useContext(PhaseContext);
  return (
    <Slot.Root data-reorder-item={id} data-reorder-state={id !== undefined && item?.id === id ? item.phase : undefined}>
      {children}
    </Slot.Root>
  );
}

type Box = { id: string; top: number; bottom: number };

function boxesIn(root: HTMLElement): Box[] {
  const boxes = new Map<string, Box>();
  for (const element of root.querySelectorAll<HTMLElement>('[data-reorder-item]')) {
    const id = element.dataset.reorderItem!;
    const { top, bottom } = element.getBoundingClientRect();
    const known = boxes.get(id);
    boxes.set(id, { id, top: Math.min(top, known?.top ?? top), bottom: Math.max(bottom, known?.bottom ?? bottom) });
  }
  return [...boxes.values()];
}

function dropAt(root: HTMLElement, id: string, clientY: number): { toIndex: number; top: number | null } {
  const boxes = boxesIn(root);
  const from = boxes.findIndex((box) => box.id === id);
  const insertAt = boxes.filter(({ top, bottom }) => clientY > (top + bottom) / 2).length;
  const toIndex = insertAt > from ? insertAt - 1 : insertAt;
  const edge = insertAt < boxes.length ? boxes[insertAt]?.top : boxes.at(-1)?.bottom;
  const top = toIndex === from || edge === undefined ? null : edge - root.getBoundingClientRect().top;
  return { toIndex, top };
}

function scrollerOf(element: HTMLElement): Element {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
  }
  return document.documentElement;
}

function scrollNear(scroller: Element, clientY: number): boolean {
  const isPage = scroller === document.documentElement;
  const { top, bottom } = isPage ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
  const distance = clientY < top + scrollEdge ? -scrollStep : clientY > bottom - scrollEdge ? scrollStep : 0;
  const before = scroller.scrollTop;
  scroller.scrollTop += distance;
  return scroller.scrollTop !== before;
}

type Point = { clientX: number; clientY: number };
type Drag = Point & { pointerId: number; startY: number; isMoving: boolean; frame: number };

export type ReorderMenuLabels = { top: string; up: string; down: string; bottom: string };

export type ReorderHandleProps = {
  id: string;
  label: string;
  // What follows the pointer while the item is dragged: the name and, after it, a short note.
  dragLabel: string;
  dragNote?: string;
  position: number;
  count: number;
  menuLabels: ReorderMenuLabels;
  announcement: (position: number) => string;
  onMove: (toIndex: number) => void;
};

export function ReorderHandle({
  id,
  label,
  dragLabel,
  dragNote,
  position,
  count,
  menuLabels,
  announcement,
  onMove,
}: ReorderHandleProps) {
  const list = useContext(ListContext);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  const hasDragged = useRef(false);
  const hasMoved = useRef(false);
  const stopWatching = useRef<() => void>(() => undefined);
  const [isDragging, setIsDragging] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useLayoutEffect(() => {
    if (hasMoved.current) {
      hasMoved.current = false;
      buttonRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [position]);

  const move = (toIndex: number) => {
    if (toIndex === position || toIndex < 0 || toIndex >= count) {
      return;
    }
    hasMoved.current = true;
    list?.announce(announcement(toIndex + 1));
    list?.land(id);
    onMove(toIndex);
  };

  const endDrag = () => {
    stopWatching.current();
    stopWatching.current = () => undefined;
    drag.current = null;
    setIsDragging(false);
  };

  useEffect(() => () => stopWatching.current(), []);

  const follow = () => {
    const root = list?.root();
    const current = drag.current;
    if (root && current) {
      const { clientX: x, clientY: y } = current;
      list?.drag({ id, tag: { label: dragLabel, note: dragNote }, x, y, lineTop: dropAt(root, id, y).top });
    }
  };

  const scroll = () => {
    const current = drag.current;
    const button = buttonRef.current;
    if (!current || !button) {
      return;
    }
    if (scrollNear(scrollerOf(button), current.clientY)) {
      follow();
    }
    current.frame = requestAnimationFrame(scroll);
  };

  const endOwnDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (drag.current?.pointerId === event.pointerId) {
      endDrag();
    }
  };

  const startMoving = (current: Drag) => {
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        endDrag();
      }
    };
    document.addEventListener('keydown', cancel, true);
    stopWatching.current = () => {
      document.removeEventListener('keydown', cancel, true);
      cancelAnimationFrame(current.frame);
      list?.release();
    };
    setIsDragging(true);
    current.isMoving = true;
    current.frame = requestAnimationFrame(scroll);
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    // Why: the menu would open on the press already, before it is known whether this is a drag.
    event.preventDefault();
    if (event.button !== 0 || drag.current) {
      return;
    }
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    hasDragged.current = false;
    const { pointerId, clientX, clientY } = event;
    drag.current = { pointerId, startY: clientY, clientX, clientY, isMoving: false, frame: 0 };
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) {
      return;
    }
    current.clientX = event.clientX;
    current.clientY = event.clientY;
    if (!current.isMoving) {
      if (Math.abs(event.clientY - current.startY) < dragThreshold) {
        return;
      }
      hasDragged.current = true;
      startMoving(current);
    }
    follow();
  };

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    const root = list?.root();
    if (!current || current.pointerId !== event.pointerId) {
      return;
    }
    const toIndex = current.isMoving && root ? dropAt(root, id, event.clientY).toIndex : position;
    endDrag();
    move(toIndex);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (drag.current?.isMoving) {
      event.preventDefault();
      return;
    }
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (step !== 0) {
      event.preventDefault();
      move(position + step);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setIsOpen(true);
    }
  };

  const items = [
    { label: menuLabels.top, icon: <ArrowUpToLine aria-hidden />, toIndex: 0 },
    { label: menuLabels.up, icon: <ArrowUp aria-hidden />, toIndex: position - 1 },
    { label: menuLabels.down, icon: <ArrowDown aria-hidden />, toIndex: position + 1 },
    { label: menuLabels.bottom, icon: <ArrowDownToLine aria-hidden />, toIndex: count - 1 },
  ];

  return (
    <ReorderGrip>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <IconButton
            ref={buttonRef}
            size={ControlSize.Small}
            label={label}
            icon={<GripVertical aria-hidden />}
            tooltip={false}
            data-reorder-handle
            data-dragging={isDragging}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={endOwnDrag}
            onLostPointerCapture={endOwnDrag}
            onKeyDown={onKeyDown}
            onClick={() => {
              if (!hasDragged.current) {
                setIsOpen(true);
              }
              hasDragged.current = false;
            }}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {items.map((item) => (
            <DropdownMenuItem
              key={item.label}
              icon={item.icon}
              disabled={item.toIndex === position || item.toIndex < 0 || item.toIndex >= count}
              onSelect={() => move(item.toIndex)}
            >
              {item.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </ReorderGrip>
  );
}
