import { useCallback, useState } from 'react';

function pageScrolls() {
  const { scrollHeight, clientHeight } = document.documentElement;
  return scrollHeight > clientHeight;
}

function scrollBarWidth() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position: absolute; visibility: hidden; overflow-y: scroll';
  document.body.append(probe);
  const width = Math.ceil(probe.getBoundingClientRect().width);
  probe.remove();
  return width;
}

export function useIsNarrow(limit: number) {
  const [isNarrow, setIsNarrow] = useState<boolean | null>(null);
  const ref = useCallback(
    (node: HTMLElement | null) => {
      if (!node) {
        return;
      }
      let last: boolean | null = null;
      let missingScrollBar = 0;
      const measure = (width: number) => {
        // Why: a hidden element has no width, it keeps the last answer.
        if (width === 0) {
          setIsNarrow((answer) => answer ?? false);
          return;
        }
        // Why: when only two columns need the scroll bar of the page, they would lose its width again and switch forever.
        const isHeld = width < limit + missingScrollBar && !pageScrolls();
        const next = width < limit || isHeld;
        if (!next) {
          missingScrollBar = 0;
        } else if (last === false) {
          missingScrollBar = pageScrolls() ? scrollBarWidth() : 0;
        }
        last = next;
        setIsNarrow(next);
      };
      measure(node.getBoundingClientRect().width);
      const observer = new ResizeObserver(([entry]) => measure(entry!.contentRect.width));
      observer.observe(node);
      return () => observer.disconnect();
    },
    [limit],
  );

  return [isNarrow, ref] as const;
}
