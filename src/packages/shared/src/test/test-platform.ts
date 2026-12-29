import { vi } from 'vitest';

import { NotificationPermission, type Platform } from '../platform/platform';

export const testStudioDownloadUrl = 'https://downloads.example/Lorewyrm-Studio-mac.dmg';

export function createTestPlatform(): Platform {
  return {
    storage: {
      get: (key) => window.localStorage.getItem(key),
      set: (key, value) => window.localStorage.setItem(key, value),
      remove: (key) => window.localStorage.removeItem(key),
    },
    files: { pick: vi.fn(() => Promise.resolve(null)), save: vi.fn(() => Promise.resolve(true)) },
    notifications: {
      permission: () => NotificationPermission.Granted,
      requestPermission: () => Promise.resolve(NotificationPermission.Granted),
      notify: vi.fn(),
    },
    links: { copy: vi.fn(() => Promise.resolve()) },
    studioDownloadUrl: null,
    clientUpdate: { reload: vi.fn() },
    asksBeforeClosing: true,
  };
}
