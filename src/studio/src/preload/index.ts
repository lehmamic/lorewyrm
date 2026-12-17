import { contextBridge, ipcRenderer } from 'electron';

import type { StudioApi } from './studio-api';

const studio: StudioApi = {
  version: () => ipcRenderer.invoke('studio:version'),
  auth: {
    user: () => ipcRenderer.invoke('studio:auth:user'),
    signIn: () => ipcRenderer.invoke('studio:auth:sign-in'),
    signOut: () => ipcRenderer.invoke('studio:auth:sign-out'),
  },
  graphql: (request) => ipcRenderer.invoke('studio:graphql', request),
  files: {
    save: (request) => ipcRenderer.invoke('studio:files:save', request),
  },
  notify: (notification) => ipcRenderer.invoke('studio:notify', notification),
};

contextBridge.exposeInMainWorld('studio', studio);
