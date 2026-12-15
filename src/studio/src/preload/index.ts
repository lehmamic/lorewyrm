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
};

contextBridge.exposeInMainWorld('studio', studio);
