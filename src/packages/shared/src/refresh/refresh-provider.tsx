import { Instant } from '@js-joda/core';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import type { AppRelayEnvironment } from '../relay/app-relay-environment';
import { RefreshResult } from '../relay/refresh-result';
import { createRefreshController } from './create-refresh-controller';
import { RefreshContext } from './refresh-context';
import { isOnline as readIsOnline, useIsOnline } from './use-is-online';
import { useRefreshShortcut } from './use-refresh-shortcut';

const isInFront = () => document.visibilityState === 'visible' && document.hasFocus();

export function RefreshProvider({ environment, children }: { environment: AppRelayEnvironment; children: ReactNode }) {
  const showError = useErrorToast();
  const isOnline = useIsOnline();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const controller = useMemo(
    () =>
      createRefreshController({
        refresh: () => environment.refresh(),
        now: () => Instant.now(),
        isOnline: readIsOnline,
        onRunningChange: setIsRefreshing,
      }),
    [environment],
  );

  useEffect(() => {
    const onPresenceChange = () => (isInFront() ? controller.comeBack() : controller.leave());

    onPresenceChange();
    window.addEventListener('blur', controller.leave);
    window.addEventListener('focus', onPresenceChange);
    document.addEventListener('visibilitychange', onPresenceChange);
    window.addEventListener('online', controller.reconnect);

    return () => {
      window.removeEventListener('blur', controller.leave);
      window.removeEventListener('focus', onPresenceChange);
      document.removeEventListener('visibilitychange', onPresenceChange);
      window.removeEventListener('online', controller.reconnect);
      controller.dispose();
    };
  }, [controller]);

  const refresh = useCallback(() => {
    if (!readIsOnline()) {
      return;
    }
    void controller.refresh().then((result) => {
      if (result === RefreshResult.Failed) {
        showError(result);
      }
    });
  }, [controller, showError]);

  useRefreshShortcut(refresh);

  const value = useMemo(() => ({ refresh, isRefreshing, isOnline }), [isOnline, isRefreshing, refresh]);

  return <RefreshContext value={value}>{children}</RefreshContext>;
}
