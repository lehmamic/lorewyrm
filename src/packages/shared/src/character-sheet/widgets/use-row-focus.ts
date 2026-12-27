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

function rowsIn(root: HTMLElement, group: string) {
  const section = root.querySelector(`[data-group="${group}"]`);
  return { section, rows: [...(section?.querySelectorAll<HTMLElement>('[data-row]') ?? [])] };
}

function focusTarget(root: HTMLElement, { group, row, sharedRow, position, column, move }: RowFocus) {
  const { section, rows } = rowsIn(root, group);
  const shared = rows.find((element) => element.dataset.row === sharedRow);
  const kept = rows.find((element) => element.dataset.row === row);
  if (!move && kept?.querySelector(`[data-column="${column}"] :is(${controls})`)) {
    return null;
  }
  const atPosition = rows[Math.min(position, rows.length - 1)];
  const next = (move ? shared : kept) ?? atPosition;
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
    const { move, group, sharedRow } = change.focus;
    const hasRest = rowsIn(rootRef.current, group).rows.some((element) => element.dataset.row === sharedRow);
    if (move === 'always' || (move === 'toRest' && hasRest)) {
      focusTarget(rootRef.current, change.focus)?.focus();
      return;
    }
    // Why: during a blur the browser has not yet focused the next control, so only afterwards it shows whether the focus is lost.
    timer.current = window.setTimeout(() => {
      const active = document.activeElement;
      if (rootRef.current && (active === document.body || active?.matches(':disabled'))) {
        focusTarget(rootRef.current, { ...change.focus, move: undefined })?.focus();
      }
    });
  }, [state]);

  const focusAfterChange = (focus: RowFocus) => {
    pending.current = { state, focus };
  };

  return { rootRef, focusAfterChange };
}
