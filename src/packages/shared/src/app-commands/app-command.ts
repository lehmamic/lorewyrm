import type { ReactNode } from 'react';

export const AppCommandSection = {
  GoTo: 'go-to' as AppCommandSection,
  Create: 'create' as AppCommandSection,
  Character: 'character' as AppCommandSection,
  Appearance: 'appearance' as AppCommandSection,
  Agent: 'agent' as AppCommandSection,
};
export type AppCommandSection = 'go-to' | 'create' | 'character' | 'appearance' | 'agent';

export const AppCommandGroup = {
  Commands: 'commands' as AppCommandGroup,
  Sessions: 'sessions' as AppCommandGroup,
  World: 'world' as AppCommandGroup,
  CampaignContent: 'campaign-content' as AppCommandGroup,
  Characters: 'characters' as AppCommandGroup,
  Compendium: 'compendium' as AppCommandGroup,
  Campaigns: 'campaigns' as AppCommandGroup,
};
export type AppCommandGroup =
  'commands' | 'sessions' | 'world' | 'campaign-content' | 'characters' | 'compendium' | 'campaigns';

export const AppCommandSearchKind = {
  List: 'list' as const,
  Query: 'query' as const,
};
export type AppCommandSearchKind = 'list' | 'query';

export type AppCommandValues = Readonly<Record<string, string>>;

export type AppCommandProperty = {
  type: 'string';
  title: string;
  enum?: readonly string[];
  minLength?: number;
};

export type AppCommandParameters = {
  type: 'object';
  properties: Readonly<Record<string, AppCommandProperty>>;
  required: readonly string[];
};

export type AppCommandHit = {
  key: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  parameters: AppCommandValues;
};

export type AppCommandListSearch = {
  kind: 'list';
  group: AppCommandGroup;
  load: () => Promise<AppCommandHit[]>;
  next?: () => Promise<AppCommandHit | null>;
};

export type AppCommandQuerySearch = {
  kind: 'query';
  group: AppCommandGroup;
  find: (text: string) => Promise<AppCommandHit[]>;
};

export type AppCommandSearch = AppCommandListSearch | AppCommandQuerySearch;

export type AppCommand = {
  id: string;
  title: string;
  section: AppCommandSection;
  icon?: ReactNode;
  parameters: AppCommandParameters;
  isAvailable: boolean;
  run: (parameters: AppCommandValues) => void | Promise<void>;
  search?: AppCommandSearch;
};

export const noParameters: AppCommandParameters = { type: 'object', properties: {}, required: [] };
