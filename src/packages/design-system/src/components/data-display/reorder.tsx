import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, GripVertical } from 'lucide-react';
import {
  createContext,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import { VisuallyHidden } from '../core/visually-hidden';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../overlays/dropdown-menu';
import { ReorderDropLine, ReorderGrip, ReorderRoot } from './reorder.styled';

const dragThreshold = 4;
const scrollEdge = 48;
const scrollStep = 12;

type List = {
  root: () => HTMLDivElement | null;
  showLine: (top: number | null) => void;
  announce: (text: string) => void;
};

const ListContext = createContext<List | null>(null);

export type ReorderListProps = { children: ReactNode; className?: string };

// Why: every element of one item carries data-reorder-item with its id, so an item can take several rows of a table.
export function ReorderList({ children, className }: ReorderListProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [list] = useState<List>(() => ({ root: () => ref.current, showLine: setLine, announce: setAnnouncement }));

  return (
    <ListContext.Provider value={list}>
      <ReorderRoot ref={ref} className={className}>
        {children}
        {line !== null && <ReorderDropLine data-reorder-line $top={line} />}
        <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      </ReorderRoot>
    </ListContext.Provider>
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

type Drag = { pointerId: number; startY: number; clientY: number; isMoving: boolean; frame: number };

export type ReorderMenuLabels = { top: string; up: string; down: string; bottom: string };

export type ReorderHandleProps = {
  id: string;
  label: string;
  position: number;
  count: number;
  menuLabels: ReorderMenuLabels;
  announcement: (position: number) => string;
  onMove: (toIndex: number) => void;
};

export function ReorderHandle({ id, label, position, count, menuLabels, announcement, onMove }: ReorderHandleProps) {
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
      list?.showLine(dropAt(root, id, current.clientY).top);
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
      list?.showLine(null);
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
    const { pointerId, clientY } = event;
    drag.current = { pointerId, startY: clientY, clientY, isMoving: false, frame: 0 };
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) {
      return;
    }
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
