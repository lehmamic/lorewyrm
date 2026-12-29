export const NotificationPermission = {
  Granted: 'granted' as NotificationPermission,
  Denied: 'denied' as NotificationPermission,
  Default: 'default' as NotificationPermission,
};
export type NotificationPermission = 'granted' | 'denied' | 'default';

export type PlatformStorage = {
  get: (key: string) => string | null;
  set: (key: string, value: string) => void;
  remove: (key: string) => void;
};

export type PickFileOptions = { accept?: string[] };

export type SaveFileRequest = { name: string; content: string | Blob; type?: string };

export type PlatformFiles = {
  pick: (options?: PickFileOptions) => Promise<File | null>;
  save: (request: SaveFileRequest) => Promise<boolean>;
};

export type PlatformNotification = { title: string; body?: string };

export type PlatformNotifications = {
  permission: () => NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
  notify: (notification: PlatformNotification) => void;
};

export type PlatformLinks = {
  copy: (path: string) => Promise<void>;
};

export type ClientUpdate = { reload: () => void } | { settingsPath: string };

export type Platform = {
  storage: PlatformStorage;
  files: PlatformFiles;
  notifications: PlatformNotifications;
  links: PlatformLinks;
  studioDownloadUrl: string | null;
  clientUpdate: ClientUpdate;
  // A window of the Studio would silently stay open
  asksBeforeClosing: boolean;
};
