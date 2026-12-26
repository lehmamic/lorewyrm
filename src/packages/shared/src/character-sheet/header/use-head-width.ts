import { type RefObject, useLayoutEffect, useState } from 'react';

export function useHeadWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = () => setWidth((last) => node.clientWidth || last);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
