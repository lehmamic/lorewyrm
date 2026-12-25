import type { AgentAccess, AgentEffort, AgentFailure, AgentId, AgentImageResult } from '../../preload/agent-api';
import type { Command } from './platform-command';
import type { SessionFolder } from './session-folders';

export type McpAccess = { url: string; appUrl?: string; secret: string };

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

export type ImageRequest = AgentRequest & { prompt: string };

export type ImageReply = AgentImageResult;

export type ImageMaker = {
  launch: (request: ImageRequest) => Promise<AgentLaunch>;
  read: (end: JobEnd) => Promise<ImageReply>;
  clear: (end: JobEnd) => Promise<void>;
};

export type AgentAdapter = {
  id: AgentId;
  supports: (access: AgentAccess) => boolean;
  startSession: (request: SessionRequest) => Promise<AgentLaunch>;
  resumeSession: (request: SessionRequest) => Promise<AgentLaunch>;
  job: (request: JobRequest) => Promise<AgentLaunch>;
  readJob: (end: JobEnd) => JobReply;
  keepOnly?: (sessionIds: readonly string[]) => Promise<void>;
  images?: ImageMaker;
};

export type AdapterDependencies = {
  platform: NodeJS.Platform;
  home: string;
  environment: () => NodeJS.ProcessEnv;
};

// Some agents load these from the shared workspace, so no session may leave instructions there for the next one
export const instructionEntries = ['.agents', '.claude', '.codex', '.gemini', 'AGENTS.md', 'GEMINI.md', 'CLAUDE.md'];

export const mcpServerName = 'lorewyrm';
export const appServerName = 'lorewyrm-app';

export const mcpServersOf = (mcp: McpAccess | undefined): { name: string; url: string; secret: string }[] =>
  mcp
    ? [
        { name: mcpServerName, url: mcp.url, secret: mcp.secret },
        ...(mcp.appUrl ? [{ name: appServerName, url: mcp.appUrl, secret: mcp.secret }] : []),
      ]
    : [];
