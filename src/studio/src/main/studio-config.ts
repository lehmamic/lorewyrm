import { app } from 'electron';

export type StudioConfig = {
  issuer: string;
  apiUrl: string;
  webUrl: string;
  clientId: string;
  redirectPort: number;
};

const production = {
  issuer: 'https://auth.lehmamic.ch/realms/lorewyrm',
  apiUrl: 'https://lorewyrm.lehmamic.ch',
  webUrl: 'https://lorewyrm.lehmamic.ch',
};

const local = {
  issuer: 'https://auth.lehmamic.ch/realms/lorewyrm-local',
  apiUrl: 'http://localhost:5280',
  webUrl: 'http://localhost:5173',
};

export function loadStudioConfig(): StudioConfig {
  const defaults = app.isPackaged ? production : local;

  return {
    issuer: process.env.DMTOOL_ISSUER ?? defaults.issuer,
    apiUrl: process.env.DMTOOL_API_URL ?? defaults.apiUrl,
    webUrl: process.env.DMTOOL_WEB_URL ?? defaults.webUrl,
    clientId: 'lorewyrm-studio',
    redirectPort: 47813,
  };
}
