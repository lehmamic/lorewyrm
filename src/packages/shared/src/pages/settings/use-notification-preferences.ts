import { useCallback, useState } from 'react';

import type { PlatformStorage } from '../../platform/platform';
import { usePlatform } from '../../platform/platform-context';

export type NotificationPreferences = {
  sessionSummaryEmail: boolean;
  whatsAppGroup: boolean;
};

export const notificationStorageKey = 'dm-tool-notifications';

const defaults: NotificationPreferences = {
  sessionSummaryEmail: true,
  whatsAppGroup: false,
};

function read(storage: PlatformStorage): NotificationPreferences {
  try {
    const stored = storage.get(notificationStorageKey);
    return stored ? { ...defaults, ...(JSON.parse(stored) as Partial<NotificationPreferences>) } : defaults;
  } catch {
    return defaults;
  }
}

export function useNotificationPreferences() {
  const { storage } = usePlatform();
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => read(storage));

  const update = useCallback(
    (change: Partial<NotificationPreferences>) => {
      setPreferences((current) => {
        const next = { ...current, ...change };
        storage.set(notificationStorageKey, JSON.stringify(next));
        return next;
      });
    },
    [storage],
  );

  return { preferences, update };
}
