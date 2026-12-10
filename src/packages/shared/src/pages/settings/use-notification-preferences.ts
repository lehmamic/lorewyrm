import { useCallback, useState } from 'react';

export type NotificationPreferences = {
  sessionSummaryEmail: boolean;
  whatsAppGroup: boolean;
};

export const notificationStorageKey = 'dm-tool-notifications';

const defaults: NotificationPreferences = {
  sessionSummaryEmail: true,
  whatsAppGroup: false,
};

function read(): NotificationPreferences {
  try {
    const stored = window.localStorage.getItem(notificationStorageKey);
    return stored ? { ...defaults, ...(JSON.parse(stored) as Partial<NotificationPreferences>) } : defaults;
  } catch {
    return defaults;
  }
}

export function useNotificationPreferences() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(read);

  const update = useCallback((change: Partial<NotificationPreferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...change };

      try {
        window.localStorage.setItem(notificationStorageKey, JSON.stringify(next));
      } catch {
        return next;
      }

      return next;
    });
  }, []);

  return { preferences, update };
}
