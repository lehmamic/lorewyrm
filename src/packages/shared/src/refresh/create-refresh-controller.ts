import { Duration, type Instant } from '@js-joda/core';

import { RefreshResult } from '../relay/refresh-result';

export const minimumAway = Duration.ofSeconds(60);
export const minimumPause = Duration.ofSeconds(30);

type RefreshControllerOptions = {
  refresh: () => Promise<RefreshResult>;
  now: () => Instant;
  isOnline: () => boolean;
  onRunningChange: (isRunning: boolean) => void;
};

export type RefreshController = {
  refresh: () => Promise<RefreshResult>;
  leave: () => void;
  comeBack: () => void;
  reconnect: () => void;
  dispose: () => void;
};

export function createRefreshController({
  refresh,
  now,
  isOnline,
  onRunningChange,
}: RefreshControllerOptions): RefreshController {
  let running: Promise<RefreshResult> | null = null;
  let lastStart: Instant | null = null;
  let leftAt: Instant | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cancelPostponed = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const start = (): Promise<RefreshResult> => {
    if (running) {
      return running;
    }
    cancelPostponed();
    lastStart = now();
    onRunningChange(true);
    running = refresh()
      .catch(() => RefreshResult.Failed)
      .finally(() => {
        running = null;
        onRunningChange(false);
      });
    return running;
  };

  const startAutomatic = async (canRetry: boolean) => {
    const result = await start();
    if (result !== RefreshResult.Refreshed && canRetry) {
      request(false);
    }
  };

  const request = (canRetry: boolean) => {
    if (!isOnline() || timer !== null) {
      return;
    }
    const pause = lastStart ? minimumPause.minus(Duration.between(lastStart, now())) : Duration.ZERO;
    if (!running && (pause.isNegative() || pause.isZero())) {
      void startAutomatic(canRetry);
      return;
    }
    timer = setTimeout(
      () => {
        timer = null;
        request(canRetry);
      },
      Math.max(pause.toMillis(), 1_000),
    );
  };

  return {
    refresh: start,
    leave: () => {
      leftAt ??= now();
    },
    comeBack: () => {
      const wasAwayLongEnough = leftAt !== null && Duration.between(leftAt, now()).compareTo(minimumAway) >= 0;
      leftAt = null;
      if (wasAwayLongEnough) {
        request(true);
      }
    },
    reconnect: () => request(true),
    dispose: cancelPostponed,
  };
}
