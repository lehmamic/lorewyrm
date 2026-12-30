import { useEffect, useRef, useState } from 'react';

import { Breakpoint } from '@lorewyrm/design-system';

export function useIsMainAreaNarrow<Target extends HTMLElement>() {
  const ref = useRef<Target>(null);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const main = ref.current?.closest('main');
    if (!main) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => setIsNarrow(entry.contentRect.width < Breakpoint.Laptop));
    observer.observe(main);
    return () => observer.disconnect();
  }, []);

  return { ref, isNarrow };
}
