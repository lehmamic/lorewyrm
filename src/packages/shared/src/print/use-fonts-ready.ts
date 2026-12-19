import { useEffect, useState } from 'react';

export function useFontsReady(): boolean {
  const [isReady, setIsReady] = useState(!('fonts' in document));

  useEffect(() => {
    if (!('fonts' in document)) {
      return;
    }
    let active = true;
    void document.fonts.ready.then(() => active && setIsReady(true));
    return () => {
      active = false;
    };
  }, []);

  return isReady;
}
