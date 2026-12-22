import { useLingui } from '@lingui/react/macro';
import { Download } from 'lucide-react';
import { useMemo } from 'react';

import { useStudioDownload } from '../../studio-download/use-studio-download';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';

export function useStudioCommands(): AppCommand[] {
  const { t } = useLingui();
  const { url, dismissHint } = useStudioDownload();

  return useMemo(
    (): AppCommand[] =>
      url
        ? [
            {
              id: 'studio.download',
              title: t`Download Studio for Mac`,
              section: AppCommandSection.GoTo,
              effect: AppCommandEffect.Change,
              icon: <Download aria-hidden />,
              parameters: noParameters,
              isAvailable: true,
              run: () => {
                window.open(url, '_blank', 'noopener,noreferrer');
                dismissHint();
              },
            },
          ]
        : [],
    [dismissHint, t, url],
  );
}
