import { useLingui } from '@lingui/react/macro';
import { RefreshCw } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';

import { isApplePlatform } from '../platform/is-apple-platform';
import { useRefresh } from './refresh-context';

export function RefreshButton() {
  const { t } = useLingui();
  const { refresh, isRefreshing, isOnline } = useRefresh();

  return (
    <IconButton
      label={t`Refresh`}
      icon={<RefreshCw aria-hidden />}
      shortcut={isApplePlatform() ? '⌘ R' : 'Ctrl R'}
      isBusy={isRefreshing}
      disabled={!isOnline}
      onClick={refresh}
    />
  );
}
