import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, Notification, shell } from 'electron';

import { UpdateBlocker } from '../preload/update-api';
import { type HandleIpc, registerAgentIpc } from './agents/agent-ipc';
import { StudioAgents } from './agents/studio-agents';
import { executeGraphQL, type GraphQLRequest } from './api-client';
import { AppBridge } from './app-control/app-bridge';
import { appMenuTemplate } from './app-menu';
import { OidcSession } from './auth/oidc-session';
import { handleImageProtocol, registerImageScheme } from './image-protocol';
import { isAppUrl, isExternalHttpUrl } from './navigation-policy';
import { copyLink, saveFile, showNotification } from './platform-ipc';
import { loadStudioConfig } from './studio-config';
import { createFakeUpdateEngine } from './updates/fake-update-engine';
import { isMutation } from './updates/is-mutation';
import { PendingCalls } from './updates/pending-calls';
import { StudioUpdater } from './updates/studio-updater';
import { createUpdateEngine, type UpdateEngine } from './updates/update-engine';
import { registerUpdateIpc } from './updates/update-ipc';
import { UpdateSettingsStore } from './updates/update-settings-store';

function logLoadError(error: unknown) {
  if ((error as { code?: string }).code !== 'ERR_ABORTED') {
    console.error('Failed to load renderer', error);
  }
}

const pendingCallsTimeoutMs = 5_000;

const hidden = process.env.DM_STUDIO_HIDDEN === '1';

function openExternally(url: string) {
  if (isExternalHttpUrl(url)) {
    void shell.openExternal(url);
  }
}

function chooseUpdateEngine(): UpdateEngine | null {
  if (app.isPackaged) {
    return process.platform === 'darwin' ? createUpdateEngine() : null;
  }
  const answer = process.env.DM_STUDIO_UPDATE_FAKE;
  return answer ? createFakeUpdateEngine(answer) : null;
}

function createWindow(appBridge: AppBridge) {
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

  window.on('closed', () => appBridge.windowClosed());
  window.webContents.on('render-process-gone', () => appBridge.windowClosed());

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
  const session = new OidcSession(config, () => void agents.endAll());

  const appBridge = new AppBridge((request) => {
    const [window] = BrowserWindow.getAllWindows();
    window?.webContents.send('studio:app:request', request);
    return window !== undefined;
  });
  ipcMain.on('studio:app:answer', (_event, answer: unknown) => appBridge.answer(answer));

  const agents = new StudioAgents({
    folder: join(app.getPath('userData'), 'agents'),
    home: homedir(),
    workspace: (app.isPackaged ? undefined : process.env.DM_STUDIO_AGENT_WORKSPACE) ?? join(homedir(), '.lorewyrm'),
    skills: app.isPackaged
      ? join(process.resourcesPath, 'skills')
      : join(import.meta.dirname, '../../skills/.agents/skills'),
    apiUrl: config.apiUrl,
    searchPath: app.isPackaged ? undefined : process.env.DM_STUDIO_AGENT_PATH,
    accessToken: () => session.accessToken(),
    currentUser: async () => (await session.savedUser())?.email ?? null,
    executeGraphQL: (request) => executeGraphQL(config, session, request),
    openExternally,
    askApp: (sessionId, action) => appBridge.request(sessionId, action),
    emit: (event) => {
      for (const { webContents } of BrowserWindow.getAllWindows()) {
        webContents.send('studio:agents:event', event);
      }
    },
  });
  const handleIpc: HandleIpc = (channel, handler) => ipcMain.handle(channel, (_event, ...args) => handler(...args));
  registerAgentIpc(handleIpc, agents);

  let isStopped = false;
  app.on('before-quit', (event) => {
    if (isStopped) {
      return;
    }
    event.preventDefault();
    void agents.stop().finally(() => {
      isStopped = true;
      app.quit();
    });
  });

  const saves = new PendingCalls();
  const updater = new StudioUpdater({
    engine: chooseUpdateEngine(),
    version: app.getVersion(),
    store: new UpdateSettingsStore(join(app.getPath('userData'), 'updates.json'), app.getVersion()),
    onChange: (view) => {
      for (const { webContents } of BrowserWindow.getAllWindows()) {
        webContents.send('studio:updates:change', view);
      }
    },
    blocker: () => (agents.isBusy ? UpdateBlocker.AgentBusy : null),
    isSaving: () => saves.isRunning,
    finishPendingWork: () => saves.settled(pendingCallsTimeoutMs),
    prepareQuit: async () => {
      await agents.stop();
      isStopped = true;
    },
    cancelQuit: () => {
      isStopped = false;
    },
  });
  registerUpdateIpc(handleIpc, updater);
  void updater.start();

  ipcMain.handle('studio:auth:user', () => session.user());
  ipcMain.handle('studio:auth:sign-in', (_event, locale: unknown) => session.signIn(locale));
  ipcMain.handle('studio:auth:sign-out', async () => {
    await Promise.all([agents.endAll(), session.signOut()]);
  });
  ipcMain.handle('studio:graphql', (_event, request: GraphQLRequest) => {
    const call = executeGraphQL(config, session, request);
    return isMutation(request) ? saves.track(call) : call;
  });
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

  Menu.setApplicationMenu(Menu.buildFromTemplate(appMenuTemplate(process.platform)));
  createWindow(appBridge);
});

app.on('window-all-closed', () => {
  app.quit();
});
