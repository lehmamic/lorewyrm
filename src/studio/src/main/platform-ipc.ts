import { basename } from 'node:path';

import type { BrowserWindow, Dialog } from 'electron';

import type { StudioNotification, StudioSaveFileRequest } from '../preload/studio-api';

export const maxSavedFileBytes = 50 * 1024 * 1024;

export type SaveFileDependencies = {
  dialog: Pick<Dialog, 'showSaveDialog'>;
  writeFile: (path: string, content: string | Uint8Array) => Promise<void>;
};

function isSaveRequest(value: unknown): value is StudioSaveFileRequest {
  const request = value as StudioSaveFileRequest | null;
  return (
    typeof request?.name === 'string' &&
    request.name.length > 0 &&
    request.name.length <= 255 &&
    (typeof request.content === 'string' || request.content instanceof Uint8Array)
  );
}

export async function saveFile(
  window: BrowserWindow | null,
  request: unknown,
  dependencies: SaveFileDependencies,
): Promise<boolean> {
  if (!isSaveRequest(request)) {
    throw new Error('Invalid save request.');
  }
  const size = typeof request.content === 'string' ? Buffer.byteLength(request.content) : request.content.byteLength;
  if (size > maxSavedFileBytes) {
    throw new Error('The file is too large to save.');
  }
  const options = { defaultPath: basename(request.name) };
  const result = window
    ? await dependencies.dialog.showSaveDialog(window, options)
    : await dependencies.dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) {
    return false;
  }
  await dependencies.writeFile(result.filePath, request.content);
  return true;
}

export type NotificationFactory = {
  isSupported: () => boolean;
  show: (notification: StudioNotification) => void;
};

export function showNotification(notification: unknown, factory: NotificationFactory) {
  const request = notification as StudioNotification | null;
  if (typeof request?.title !== 'string' || request.title.length === 0 || !factory.isSupported()) {
    return;
  }
  factory.show({
    title: request.title.slice(0, 200),
    body: typeof request.body === 'string' ? request.body.slice(0, 1000) : undefined,
  });
}

const maxLinkLength = 4096;

function isAppPath(path: unknown, webUrl: string): path is string {
  return (
    typeof path === 'string' &&
    path.length <= maxLinkLength &&
    path.startsWith('/') &&
    URL.canParse(path, webUrl) &&
    new URL(path, webUrl).origin === new URL(webUrl).origin
  );
}

export function copyLink(path: unknown, webUrl: string, writeText: (text: string) => Promise<void> | void) {
  if (!isAppPath(path, webUrl)) {
    throw new Error('Invalid link.');
  }
  return writeText(new URL(path, webUrl).href);
}
