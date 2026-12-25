import { contextBridge, ipcRenderer } from 'electron';

import type { AgentEvent } from './agent-api';
import type { AppControlRequest } from './app-control-api';
import type { StudioApi } from './studio-api';
import type { UpdateView } from './update-api';

const studio: StudioApi = {
  version: () => ipcRenderer.invoke('studio:version'),
  auth: {
    user: () => ipcRenderer.invoke('studio:auth:user'),
    signIn: (locale) => ipcRenderer.invoke('studio:auth:sign-in', locale),
    signOut: () => ipcRenderer.invoke('studio:auth:sign-out'),
  },
  graphql: (request) => ipcRenderer.invoke('studio:graphql', request),
  files: {
    save: (request) => ipcRenderer.invoke('studio:files:save', request),
  },
  notify: (notification) => ipcRenderer.invoke('studio:notify', notification),
  copyLink: (path) => ipcRenderer.invoke('studio:copy-link', path),
  agents: {
    view: () => ipcRenderer.invoke('studio:agents:view'),
    check: () => ipcRenderer.invoke('studio:agents:check'),
    install: (id) => ipcRenderer.invoke('studio:agents:install', id),
    update: (id) => ipcRenderer.invoke('studio:agents:update', id),
    login: (id) => ipcRenderer.invoke('studio:agents:login', id),
    sendLoginCode: (code) => ipcRenderer.invoke('studio:agents:send-login-code', code),
    openLoginPage: () => ipcRenderer.invoke('studio:agents:open-login-page'),
    cancelSetup: () => ipcRenderer.invoke('studio:agents:cancel-setup'),
    saveSettings: (settings) => ipcRenderer.invoke('studio:agents:save-settings', settings),
    test: (id) => ipcRenderer.invoke('studio:agents:test', id),
    usage: (id) => ipcRenderer.invoke('studio:agents:usage', id),
    sessions: {
      list: () => ipcRenderer.invoke('studio:agents:sessions:list'),
      start: (request) => ipcRenderer.invoke('studio:agents:sessions:start', request),
      resume: (id, size, locale) => ipcRenderer.invoke('studio:agents:sessions:resume', id, size, locale),
      write: (id, data) => ipcRenderer.invoke('studio:agents:sessions:write', id, data),
      insertContext: (id, context) => ipcRenderer.invoke('studio:agents:sessions:insert-context', id, context),
      resize: (id, size) => ipcRenderer.invoke('studio:agents:sessions:resize', id, size),
      close: (id) => ipcRenderer.invoke('studio:agents:sessions:close', id),
      remove: (id) => ipcRenderer.invoke('studio:agents:sessions:remove', id),
      restore: (id) => ipcRenderer.invoke('studio:agents:sessions:restore', id),
      output: (id) => ipcRenderer.invoke('studio:agents:sessions:output', id),
    },
    jobs: {
      run: (request) => ipcRenderer.invoke('studio:agents:jobs:run', request),
      makeImage: (request) => ipcRenderer.invoke('studio:agents:jobs:make-image', request),
      cancel: () => ipcRenderer.invoke('studio:agents:jobs:cancel'),
    },
    onEvent: (listener) => {
      const forward = (_event: unknown, event: AgentEvent) => listener(event);
      ipcRenderer.on('studio:agents:event', forward);
      return () => ipcRenderer.removeListener('studio:agents:event', forward);
    },
  },
  appControl: {
    onRequest: (listener) => {
      const forward = (_event: unknown, request: AppControlRequest) => listener(request);
      ipcRenderer.on('studio:app:request', forward);
      return () => ipcRenderer.removeListener('studio:app:request', forward);
    },
    answer: (answer) => ipcRenderer.send('studio:app:answer', answer),
  },
  updates: {
    view: () => ipcRenderer.invoke('studio:updates:view'),
    check: () => ipcRenderer.invoke('studio:updates:check'),
    download: () => ipcRenderer.invoke('studio:updates:download'),
    prepareInstall: () => ipcRenderer.invoke('studio:updates:prepare-install'),
    install: () => ipcRenderer.invoke('studio:updates:install'),
    setAutomatic: (isAutomatic) => ipcRenderer.invoke('studio:updates:set-automatic', isAutomatic),
    setChannel: (channel) => ipcRenderer.invoke('studio:updates:set-channel', channel),
    onChange: (listener) => {
      const forward = (_event: unknown, view: UpdateView) => listener(view);
      ipcRenderer.on('studio:updates:change', forward);
      return () => ipcRenderer.removeListener('studio:updates:change', forward);
    },
  },
};

contextBridge.exposeInMainWorld('studio', studio);
