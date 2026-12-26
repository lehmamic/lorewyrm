import { useEffect, useLayoutEffect, useRef } from 'react';

export type RowFocus = {
  group: string;
  row: string;
  sharedRow: string;
  position: number;
  column: 'before' | 'quantity' | 'actions';
  move?: 'always' | 'toRest';
};

const controls = 'button:not(:disabled), input:not(:disabled)';

function focusTarget(root: HTMLElement, { group, row, sharedRow, position, column, move }: RowFocus) {
  const section = root.querySelector(`[data-group="${group}"]`);
  const rows = [...(section?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
  const shared = rows.find((element) => element.dataset.row === sharedRow);
  const isKept = rows.some((element) => element.dataset.row === row);
  if ((move === 'toRest' && !shared) || (!move && isKept)) {
    return null;
  }
  const next = (move && shared) || rows[Math.min(position, rows.length - 1)];
  return (
    next?.querySelector<HTMLElement>(`[data-column="${column}"] :is(${controls})`) ??
    next?.querySelector<HTMLElement>(controls) ??
    section?.querySelector<HTMLElement>(`[data-adding] :is(${controls})`)
  );
}

export function useRowFocus(state: string) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{ state: string; focus: RowFocus } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const change = pending.current;
    if (!change || change.state === state || !rootRef.current) {
      return;
    }
    pending.current = null;
    if (change.focus.move) {
      focusTarget(rootRef.current, change.focus)?.focus();
      return;
    }
    // Why: during a blur the browser has not yet focused the next control, so only afterwards it shows whether the focus is lost.
    timer.current = window.setTimeout(() => {
      if (rootRef.current && document.activeElement === document.body) {
        focusTarget(rootRef.current, change.focus)?.focus();
      }
    });
  }, [state]);

  const focusAfterChange = (focus: RowFocus) => {
    pending.current = { state, focus };
  };

  return { rootRef, focusAfterChange };
}
