import { useEffect, useState } from 'react';

import { HeadingFont, loadHeadingFont } from '@lorewyrm/design-system';

const longestWait = 5_000;

export function useFontsReady(headingFont: HeadingFont = HeadingFont.Sans): boolean {
  const [isReady, setIsReady] = useState(!('fonts' in document));

  useEffect(() => {
    if (!('fonts' in document)) {
      return;
    }
    let active = true;
    const finish = () => active && setIsReady(true);
    const timeout = setTimeout(finish, longestWait);
    void loadHeadingFont(headingFont)
      .catch(() => undefined)
      .then(() => document.fonts.ready)
      .then(finish);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [headingFont]);

  return isReady;
}
