import { join } from 'node:path';

import { app, BrowserWindow, ipcMain } from 'electron';

import { executeGraphQL, type GraphQLRequest } from './api-client';
import { OidcSession } from './auth/oidc-session';
import { loadStudioConfig } from './studio-config';

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'));
  }
}

void app.whenReady().then(() => {
  if (process.env.ELECTRON_RENDERER_URL && process.platform === 'darwin') {
    app.dock?.setIcon(join(import.meta.dirname, '../../build/icon.png'));
  }

  ipcMain.handle('studio:version', () => app.getVersion());

  const config = loadStudioConfig();
  const session = new OidcSession(config);

  ipcMain.handle('studio:auth:user', () => session.user());
  ipcMain.handle('studio:auth:sign-in', () => session.signIn());
  ipcMain.handle('studio:auth:sign-out', () => session.signOut());
  ipcMain.handle('studio:graphql', (_event, request: GraphQLRequest) => executeGraphQL(config, session, request));

  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
