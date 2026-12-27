import { type RefObject, useLayoutEffect, useRef } from 'react';

export const sheetRootAttribute = 'data-character-sheet';

// The tabs before a filter: around them, a filter belongs to what a tab shows
const targets = ['[role="tab"][aria-selected="true"]', '[role="radio"][aria-checked="true"]', 'button:not(:disabled)'];

function focusNearest(ancestors: readonly Element[]) {
  for (const ancestor of ancestors.filter((node) => node.isConnected)) {
    for (const selector of targets) {
      const target = ancestor.querySelector<HTMLElement>(selector);
      if (target) {
        target.focus();
        return;
      }
    }
  }
}

function ancestorsInSheet(element: Element): Element[] {
  const ancestors: Element[] = [];
  for (let node = element.parentElement; node; node = node.parentElement) {
    ancestors.push(node);
    if (node.hasAttribute(sheetRootAttribute)) {
      break;
    }
  }
  return ancestors;
}

// For an element that can vanish under the focus, which then would fall to the page
export function useFocusWhenRemoved(isAtRisk: boolean): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const atRisk = useRef(isAtRisk);

  useLayoutEffect(() => {
    atRisk.current = isAtRisk;
  });
  useLayoutEffect(() => {
    const element = ref.current!;
    return () => {
      const ancestors = ancestorsInSheet(element);
      queueMicrotask(() => {
        const isFocusLost = (document.activeElement ?? document.body) === document.body;
        if (atRisk.current && !element.isConnected && isFocusLost) {
          focusNearest(ancestors);
        }
      });
    };
  }, []);

  return ref;
}
