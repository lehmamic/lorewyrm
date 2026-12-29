import { NotificationPermission, type Platform } from '@lorewyrm/shared/character-sheet';

const unavailable = () => Promise.reject(new Error('The preview has no access to files, links or notifications.'));

export function createMemoryPlatform(): Platform {
  const stored = new Map<string, string>();

  return {
    storage: {
      get: (key) => stored.get(key) ?? null,
      set: (key, value) => void stored.set(key, value),
      remove: (key) => void stored.delete(key),
    },
    files: { pick: unavailable, save: unavailable },
    notifications: {
      permission: () => NotificationPermission.Denied,
      requestPermission: unavailable,
      notify: () => undefined,
    },
    links: { copy: unavailable },
    studioDownloadUrl: null,
    clientUpdate: { reload: () => window.location.reload() },
    asksBeforeClosing: false,
  };
}
