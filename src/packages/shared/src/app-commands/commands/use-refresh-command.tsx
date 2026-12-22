import { useLingui } from '@lingui/react/macro';
import { RefreshCw } from 'lucide-react';
import { useMemo } from 'react';

import { useRefresh } from '../../refresh/refresh-context';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';

export function useRefreshCommand(): AppCommand[] {
  const { t } = useLingui();
  const { refresh, isOnline } = useRefresh();

  return useMemo(
    () => [
      {
        id: 'app.refresh',
        title: t`Refresh`,
        section: AppCommandSection.App,
        effect: AppCommandEffect.Show,
        icon: <RefreshCw aria-hidden />,
        parameters: noParameters,
        isAvailable: isOnline,
        run: refresh,
      },
    ],
    [isOnline, refresh, t],
  );
}
