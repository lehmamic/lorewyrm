import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export function useIsPrinting() {
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    // Why: the browser lays out the paper right after the event, a later update would miss it.
    const update = (next: boolean) => flushSync(() => setIsPrinting(next));
    const start = () => update(true);
    const end = () => update(false);
    window.addEventListener('beforeprint', start);
    window.addEventListener('afterprint', end);
    return () => {
      window.removeEventListener('beforeprint', start);
      window.removeEventListener('afterprint', end);
    };
  }, []);

  return isPrinting;
}
