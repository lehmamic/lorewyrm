import { NotificationPermission, type Platform, settingsPath } from '@lorewyrm/shared';

import type { StudioApi } from '../../../preload/studio-api';
import { updateSettingsId } from '../updates/update-settings-id';

function pickFile(accept: string[] = []): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept.join(',');
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

export function createStudioPlatform(studio: StudioApi, storage: Storage = window.localStorage): Platform {
  return {
    storage: {
      get: (key) => storage.getItem(key),
      set: (key, value) => storage.setItem(key, value),
      remove: (key) => storage.removeItem(key),
    },
    files: {
      pick: (options) => pickFile(options?.accept),
      save: async ({ name, content }) =>
        studio.files.save({
          name,
          content: typeof content === 'string' ? content : new Uint8Array(await content.arrayBuffer()),
        }),
    },
    notifications: {
      permission: () => NotificationPermission.Granted,
      requestPermission: () => Promise.resolve(NotificationPermission.Granted),
      notify: (notification) => {
        void studio.notify(notification);
      },
    },
    links: { copy: (path) => studio.copyLink(path) },
    studioDownloadUrl: null,
    clientUpdate: { settingsPath: settingsPath(updateSettingsId) },
    asksBeforeClosing: false,
  };
}
