import { contextBridge, ipcRenderer } from 'electron';
import type { StudioApi } from './studio-api';

const studio: StudioApi = {
  version: () => ipcRenderer.invoke('studio:version'),
};

contextBridge.exposeInMainWorld('studio', studio);
