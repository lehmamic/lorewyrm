import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { app, BrowserWindow, clipboard, dialog, ipcMain, Notification, shell } from 'electron';

import { executeGraphQL, type GraphQLRequest } from './api-client';
import { OidcSession } from './auth/oidc-session';
import { handleImageProtocol, registerImageScheme } from './image-protocol';
import { isAppUrl, isExternalHttpUrl } from './navigation-policy';
import { copyLink, saveFile, showNotification } from './platform-ipc';
import { loadStudioConfig } from './studio-config';

function logLoadError(error: unknown) {
  if ((error as { code?: string }).code !== 'ERR_ABORTED') {
    console.error('Failed to load renderer', error);
  }
}

const hidden = process.env.DM_STUDIO_HIDDEN === '1';

function openExternally(url: string) {
  if (isExternalHttpUrl(url)) {
    void shell.openExternal(url);
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    show: !hidden,
    webPreferences: {
      backgroundThrottling: !hidden,
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const rendererFile = join(import.meta.dirname, '../renderer/index.html');
  const appUrl = process.env.ELECTRON_RENDERER_URL ?? pathToFileURL(rendererFile).href;

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternally(url);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url, appUrl)) {
      event.preventDefault();
      openExternally(url);
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(process.env.ELECTRON_RENDERER_URL).catch(logLoadError);
  } else {
    window.loadFile(rendererFile).catch(logLoadError);
  }
}

registerImageScheme();

void app.whenReady().then(() => {
  if (hidden) {
    app.dock?.hide();
  } else if (process.env.ELECTRON_RENDERER_URL && process.platform === 'darwin') {
    app.dock?.setIcon(join(import.meta.dirname, '../../build/icon.png'));
  }

  ipcMain.handle('studio:version', () => app.getVersion());

  const config = loadStudioConfig();
  const session = new OidcSession(config);

  ipcMain.handle('studio:auth:user', () => session.user());
  ipcMain.handle('studio:auth:sign-in', () => session.signIn());
  ipcMain.handle('studio:auth:sign-out', () => session.signOut());
  ipcMain.handle('studio:graphql', (_event, request: GraphQLRequest) => executeGraphQL(config, session, request));
  handleImageProtocol({ apiUrl: config.apiUrl, accessToken: () => session.accessToken() });
  ipcMain.handle('studio:files:save', (event, request: unknown) =>
    saveFile(BrowserWindow.fromWebContents(event.sender), request, { dialog, writeFile }),
  );
  ipcMain.handle('studio:notify', (_event, notification: unknown) =>
    showNotification(notification, {
      isSupported: () => Notification.isSupported(),
      show: (request) => new Notification(request).show(),
    }),
  );
  ipcMain.handle('studio:copy-link', (_event, path: unknown) =>
    copyLink(path, config.webUrl, (text) => clipboard.writeText(text)),
  );

  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
