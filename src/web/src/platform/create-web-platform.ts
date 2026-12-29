import { NotificationPermission, type Platform } from '@lorewyrm/shared';

import { downloadFile, pickFileWithInput } from './browser-files';
import { studioDownloadUrlFor } from './studio-download';

function permissionOf(value: string | undefined): NotificationPermission {
  return value === NotificationPermission.Granted || value === NotificationPermission.Denied
    ? value
    : NotificationPermission.Default;
}

export function createWebPlatform(
  target: Window = window,
  reload: () => void = () => target.location.reload(),
): Platform {
  const notificationApi = (target as Window & { Notification?: typeof Notification }).Notification;

  return {
    storage: {
      get: (key) => {
        try {
          return target.localStorage.getItem(key);
        } catch {
          return null;
        }
      },
      set: (key, value) => {
        try {
          target.localStorage.setItem(key, value);
        } catch {
          return;
        }
      },
      remove: (key) => {
        try {
          target.localStorage.removeItem(key);
        } catch {
          return;
        }
      },
    },
    files: { pick: pickFileWithInput, save: downloadFile },
    notifications: {
      permission: () => (notificationApi ? permissionOf(notificationApi.permission) : NotificationPermission.Denied),
      requestPermission: async () =>
        notificationApi ? permissionOf(await notificationApi.requestPermission()) : NotificationPermission.Denied,
      notify: ({ title, body }) => {
        if (notificationApi?.permission === NotificationPermission.Granted) {
          new notificationApi(title, { body });
        }
      },
    },
    links: {
      copy: (path) => target.navigator.clipboard.writeText(new URL(path, target.location.origin).href),
    },
    studioDownloadUrl: studioDownloadUrlFor(target.navigator),
    clientUpdate: { reload },
    asksBeforeClosing: true,
  };
}
