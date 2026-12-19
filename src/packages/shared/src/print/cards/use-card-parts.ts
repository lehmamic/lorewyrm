import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { splitCardText } from './split-card-text';

const limits = { first: 900, following: 1200 };
const shrinking = 0.85;
const smallestScale = 0.1;
const tolerance = 1;

export function useCardParts(body: string) {
  const [scale, setScale] = useState(1);
  const bodies = useRef(new Map<number, HTMLElement>());
  const parts = useMemo(
    () => splitCardText(body, { first: limits.first * scale, following: limits.following * scale }),
    [body, scale],
  );
  const bodyRef = useCallback(
    (index: number) => (element: HTMLElement | null) => {
      if (element) {
        bodies.current.set(index, element);
      } else {
        bodies.current.delete(index);
      }
    },
    [],
  );

  useLayoutEffect(() => {
    const isTooLong = [...bodies.current.values()].some(
      ({ scrollHeight, clientHeight }) => scrollHeight > clientHeight + tolerance,
    );
    if (isTooLong && scale > smallestScale) {
      setScale(scale * shrinking);
    }
  }, [parts, scale]);

  return { parts, bodyRef };
}
