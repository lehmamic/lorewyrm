export const UpdateChannel = {
  Stable: 'stable' as UpdateChannel,
  Test: 'test' as UpdateChannel,
};
export type UpdateChannel = 'stable' | 'test';

export const updateChannels: readonly UpdateChannel[] = [UpdateChannel.Stable, UpdateChannel.Test];

export const UpdateState = {
  Idle: 'idle' as UpdateState,
  Checking: 'checking' as UpdateState,
  None: 'none' as UpdateState,
  Available: 'available' as UpdateState,
  Downloading: 'downloading' as UpdateState,
  Ready: 'ready' as UpdateState,
  Error: 'error' as UpdateState,
};
export type UpdateState = 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'error';

export const UpdateError = {
  CheckFailed: 'check-failed' as UpdateError,
  DownloadFailed: 'download-failed' as UpdateError,
  InstallFailed: 'install-failed' as UpdateError,
};
export type UpdateError = 'check-failed' | 'download-failed' | 'install-failed';

export const UpdateBlocker = {
  AgentBusy: 'agent-busy' as UpdateBlocker,
  SavePending: 'save-pending' as UpdateBlocker,
};
export type UpdateBlocker = 'agent-busy' | 'save-pending';

export type UpdateStatus = { state: UpdateState; version?: string; percent?: number; error?: UpdateError };

export type UpdateView = {
  version: string;
  isAvailable: boolean;
  isAutomatic: boolean;
  channel: UpdateChannel;
  lastCheck: string | null;
  status: UpdateStatus;
};

export type StudioUpdatesApi = {
  view: () => Promise<UpdateView>;
  check: () => Promise<UpdateView>;
  download: () => Promise<UpdateView>;
  prepareInstall: () => Promise<UpdateBlocker | null>;
  install: () => Promise<UpdateBlocker | null>;
  setAutomatic: (isAutomatic: boolean) => Promise<UpdateView>;
  setChannel: (channel: UpdateChannel) => Promise<UpdateView>;
  onChange: (listener: (view: UpdateView) => void) => () => void;
};
