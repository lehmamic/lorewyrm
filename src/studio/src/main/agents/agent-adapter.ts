import type { AgentAccess, AgentEffort, AgentFailure, AgentId } from '../../preload/agent-api';
import type { Command } from './platform-command';
import type { SessionFolder } from './session-folders';

export type McpAccess = { url: string; secret: string };

export type AgentLaunch = Command & { cwd: string; env: NodeJS.ProcessEnv; stdin?: string };

type AgentRequest = {
  program: string;
  folder: SessionFolder;
  instructions: string;
  model?: string;
  effort?: AgentEffort;
};

export type SessionRequest = AgentRequest & {
  sessionId: string;
  access: AgentAccess;
  prompt?: string;
  mcp: McpAccess;
};

export type JobRequest = AgentRequest & { prompt: string; mcp?: McpAccess };

export type JobReply = { text: string; failure: null } | { text: null; failure: AgentFailure };

export type JobEnd = { code: number | null; out: string; error: string };

export type AgentAdapter = {
  id: AgentId;
  supports: (access: AgentAccess) => boolean;
  startSession: (request: SessionRequest) => Promise<AgentLaunch>;
  resumeSession: (request: SessionRequest) => Promise<AgentLaunch>;
  job: (request: JobRequest) => Promise<AgentLaunch>;
  readJob: (end: JobEnd) => JobReply;
};

export type AdapterDependencies = {
  platform: NodeJS.Platform;
  home: string;
  environment: () => NodeJS.ProcessEnv;
};

export const mcpServerName = 'lorewyrm';
