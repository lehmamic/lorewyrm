import { useEffect, useEffectEvent } from 'react';

type VisibleArea = { root: Element; margin: string };

// Asks once for each position in the list, so that a failed load is not tried again and again.
export function useLoadWhenVisible(
  element: Element | null,
  position: number | string,
  onVisible: () => void,
  area?: VisibleArea,
) {
  const load = useEffectEvent(onVisible);
  const root = area?.root ?? null;
  const rootMargin = area?.margin;

  useEffect(() => {
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          observer.disconnect();
          load();
        }
      },
      { root, rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, position, root, rootMargin]);
}
