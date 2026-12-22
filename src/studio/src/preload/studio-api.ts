import type { StudioAgentsApi } from './agent-api';
import type { StudioAppControlApi } from './app-control-api';
import type { StudioUpdatesApi } from './update-api';

export type StudioUser = {
  displayName: string;
  email?: string;
};

export type StudioGraphQLRequest = {
  query: string;
  variables?: Record<string, unknown>;
};

export type StudioSaveFileRequest = {
  name: string;
  content: string | Uint8Array;
};

export type StudioNotification = {
  title: string;
  body?: string;
};

export type StudioApi = {
  version: () => Promise<string>;
  auth: {
    user: () => Promise<StudioUser | null>;
    signIn: (locale: string) => Promise<StudioUser | null>;
    signOut: () => Promise<void>;
  };
  graphql: (request: StudioGraphQLRequest) => Promise<unknown>;
  files: {
    save: (request: StudioSaveFileRequest) => Promise<boolean>;
  };
  notify: (notification: StudioNotification) => Promise<void>;
  copyLink: (path: string) => Promise<void>;
  agents: StudioAgentsApi;
  appControl: StudioAppControlApi;
  updates: StudioUpdatesApi;
};
