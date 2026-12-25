export const AgentId = {
  Claude: 'claude' as AgentId,
  Codex: 'codex' as AgentId,
  Antigravity: 'antigravity' as AgentId,
};
export type AgentId = 'claude' | 'codex' | 'antigravity';

export const agentIds: readonly AgentId[] = [AgentId.Claude, AgentId.Codex, AgentId.Antigravity];

export const AgentEffort = {
  Low: 'low' as AgentEffort,
  Normal: 'normal' as AgentEffort,
  High: 'high' as AgentEffort,
};
export type AgentEffort = 'low' | 'normal' | 'high';

export const agentEfforts: readonly AgentEffort[] = [AgentEffort.Low, AgentEffort.Normal, AgentEffort.High];

export const AgentState = {
  Checking: 'checking' as AgentState,
  Missing: 'missing' as AgentState,
  TooOld: 'too-old' as AgentState,
  LoggedOut: 'logged-out' as AgentState,
  Ready: 'ready' as AgentState,
};
export type AgentState = 'checking' | 'missing' | 'too-old' | 'logged-out' | 'ready';

export const AgentFileAccess = {
  Off: 'off' as AgentFileAccess,
  Read: 'read' as AgentFileAccess,
  Write: 'write' as AgentFileAccess,
};
export type AgentFileAccess = 'off' | 'read' | 'write';

export const agentFileAccesses: readonly AgentFileAccess[] = [
  AgentFileAccess.Off,
  AgentFileAccess.Read,
  AgentFileAccess.Write,
];

export type AgentAccess = { files: AgentFileAccess; hasWeb: boolean };

export type AgentSettings = AgentAccess & { id: AgentId; isEnabled: boolean; model?: string; effort?: AgentEffort };

export const modelNamePattern = /^[a-z0-9][a-z0-9.\-[\]]{0,59}$/i;

export type AgentModel = { id: string; label: string };

export const SetupJobKind = {
  Install: 'install' as SetupJobKind,
  Update: 'update' as SetupJobKind,
  Login: 'login' as SetupJobKind,
};
export type SetupJobKind = 'install' | 'update' | 'login';

export const SetupJobError = {
  InstallFailed: 'install-failed' as SetupJobError,
  NotFoundAfterInstall: 'not-found-after-install' as SetupJobError,
  UpdateFailed: 'update-failed' as SetupJobError,
  StillTooOld: 'still-too-old' as SetupJobError,
  LoginFailed: 'login-failed' as SetupJobError,
  TooSlow: 'too-slow' as SetupJobError,
  Cancelled: 'cancelled' as SetupJobError,
};
export type SetupJobError =
  | 'install-failed'
  | 'not-found-after-install'
  | 'update-failed'
  | 'still-too-old'
  | 'login-failed'
  | 'too-slow'
  | 'cancelled';

export type SetupJob = {
  kind: SetupJobKind;
  agentId: AgentId;
  isRunning: boolean;
  error?: SetupJobError;
  output: string;
  hasLoginPage: boolean;
  isCodeWanted: boolean;
};

export type AgentView = {
  id: AgentId;
  label: string;
  program: string;
  state: AgentState;
  version?: string;
  minimumVersion: string;
  account?: string;
  isLoginUnknown: boolean;
  path?: string;
  problem?: string;
  installSource: string;
  installCommand: string;
  updateCommand: string;
  canUpdateInApp: boolean;
  hasUsage: boolean;
  canWorkWithoutFiles: boolean;
  canMakeImages: boolean;
  models: AgentModel[];
  efforts: AgentEffort[];
  settings: AgentSettings;
};

export type AgentsView = {
  agents: AgentView[];
  defaultId: AgentId | null;
  imageAgentId: AgentId | null;
  job: SetupJob | null;
};

export const AgentFailure = {
  NoAgent: 'no-agent' as AgentFailure,
  NotFound: 'not-found' as AgentFailure,
  LoggedOut: 'logged-out' as AgentFailure,
  NeedsMacOs: 'needs-mac-os' as AgentFailure,
  Busy: 'busy' as AgentFailure,
  Timeout: 'timeout' as AgentFailure,
  Cancelled: 'cancelled' as AgentFailure,
  UsedUp: 'used-up' as AgentFailure,
  NoImage: 'no-image' as AgentFailure,
  Failed: 'failed' as AgentFailure,
};
export type AgentFailure =
  | 'no-agent'
  | 'not-found'
  | 'logged-out'
  | 'needs-mac-os'
  | 'busy'
  | 'timeout'
  | 'cancelled'
  | 'used-up'
  | 'no-image'
  | 'failed';

export type AgentTestResult = { failure: AgentFailure | null; durationMs: number };

export type AgentQuota = { name: string; remaining: number };

export type AgentViewContext = {
  kind: string;
  campaignId: string | null;
  worldId: string | null;
  entityId: string | null;
  title: string | null;
};

export type AgentSession = {
  id: string;
  agentId: AgentId;
  title: string;
  campaignId: string | null;
  worldId: string | null;
  access: AgentAccess;
  isRunning: boolean;
  run: number;
};

export type TerminalSize = { columns: number; rows: number };

export type StartSessionRequest = {
  context: AgentViewContext;
  locale: string;
  prompt?: string;
  size: TerminalSize;
};

export type StartSessionResult = { session: AgentSession; failure: null } | { session: null; failure: AgentFailure };

export type TerminalOutput = { data: string; end: number };

export const AgentJobKind = {
  SessionLog: 'session-log' as AgentJobKind,
  Summary: 'summary' as AgentJobKind,
  StyleCheck: 'style-check' as AgentJobKind,
};
export type AgentJobKind = 'session-log' | 'summary' | 'style-check';

export const agentJobKinds: readonly AgentJobKind[] = [
  AgentJobKind.SessionLog,
  AgentJobKind.Summary,
  AgentJobKind.StyleCheck,
];

export type AgentJobRequest = { kind: AgentJobKind; context: AgentViewContext; locale: string };

export type AgentJobResult = { text: string; failure: null } | { text: null; failure: AgentFailure };

export const AgentImageShape = {
  Square: 'square' as AgentImageShape,
  Wide: 'wide' as AgentImageShape,
};
export type AgentImageShape = 'square' | 'wide';
export const agentImageShapes: readonly AgentImageShape[] = Object.values(AgentImageShape);

export const maximumPromptLength = 10_000;

export type AgentImageRequest = { shape: AgentImageShape; prompt: string };

export type AgentImageResult = { image: Uint8Array; failure: null } | { image: null; failure: AgentFailure };

export type AgentEvent =
  | { type: 'agents'; view: AgentsView }
  | { type: 'sessions'; sessions: AgentSession[] }
  | { type: 'output'; sessionId: string; output: TerminalOutput };

export type StudioAgentsApi = {
  view: () => Promise<AgentsView>;
  check: () => Promise<AgentsView>;
  install: (id: AgentId) => Promise<void>;
  update: (id: AgentId) => Promise<void>;
  login: (id: AgentId) => Promise<void>;
  sendLoginCode: (code: string) => Promise<boolean>;
  openLoginPage: () => Promise<void>;
  cancelSetup: () => Promise<void>;
  saveSettings: (settings: AgentSettings[]) => Promise<AgentsView>;
  test: (id: AgentId) => Promise<AgentTestResult>;
  usage: (id: AgentId) => Promise<AgentQuota[]>;
  sessions: {
    list: () => Promise<AgentSession[]>;
    start: (request: StartSessionRequest) => Promise<StartSessionResult>;
    resume: (id: string, size: TerminalSize, locale: string) => Promise<StartSessionResult>;
    write: (id: string, data: string) => Promise<void>;
    insertContext: (id: string, context: AgentViewContext) => Promise<void>;
    resize: (id: string, size: TerminalSize) => Promise<void>;
    close: (id: string) => Promise<void>;
    remove: (id: string) => Promise<void>;
    restore: (id: string) => Promise<void>;
    output: (id: string) => Promise<TerminalOutput>;
  };
  jobs: {
    run: (request: AgentJobRequest) => Promise<AgentJobResult>;
    makeImage: (request: AgentImageRequest) => Promise<AgentImageResult>;
    cancel: () => Promise<void>;
  };
  onEvent: (listener: (event: AgentEvent) => void) => () => void;
};
