import { useEffect, useEffectEvent } from 'react';

// Asks once for each count of loaded items, so that a failed load is not tried again and again.
export function useLoadWhenVisible(element: Element | null, loaded: number, onVisible: () => void) {
  const load = useEffectEvent(onVisible);

  useEffect(() => {
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        observer.disconnect();
        load();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, loaded]);
}
