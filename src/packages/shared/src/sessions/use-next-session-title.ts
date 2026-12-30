import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { nextTitleNumber } from '../titles/next-title-number';

export function useNextSessionTitle() {
  const { t } = useLingui();

  return useCallback(
    (sessions: readonly { readonly title: string }[]) => {
      const titleOf = (number: number) => t`Session ${number}`;
      const titles = sessions.map(({ title }) => title);

      return titleOf(nextTitleNumber(titles, titleOf));
    },
    [t],
  );
}
