import { useLayoutEffect, useRef, useState } from 'react';

import { Breakpoint } from '@lorewyrm/design-system';

export function useIsMainAreaNarrow<Target extends HTMLElement>() {
  const ref = useRef<Target>(null);
  const [isNarrow, setIsNarrow] = useState(false);

  useLayoutEffect(() => {
    const main = ref.current?.closest('main');
    if (!main) {
      return;
    }

    const measure = (width: number) => setIsNarrow(width > 0 && width < Breakpoint.Laptop);
    measure(main.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    observer.observe(main);
    return () => observer.disconnect();
  }, []);

  return { ref, isNarrow };
}
