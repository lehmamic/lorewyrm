import type { AgentEffort, AgentId, AgentModel, AgentQuota, AgentState } from '../../preload/agent-api';
import type { Command } from './platform-command';

export type AgentDetection = {
  state: AgentState;
  version?: string;
  account?: string;
  isLoginUnknown?: boolean;
  path?: string;
  problem?: string;
};

export type SetupCommand = Command & { env?: Record<string, string> };

export type SetupStep = { command: SetupCommand; typed: string };

export type UpdateStep = { command: SetupCommand | null; typed: string };

export type AgentSetup = {
  id: AgentId;
  label: string;
  program: string;
  command: string;
  minimumVersion: string;
  installSource: string;
  efforts: readonly AgentEffort[];
  models: () => readonly AgentModel[];
  detect: () => Promise<AgentDetection>;
  installStep: () => SetupStep;
  updateStep: (path: string) => UpdateStep;
  loginStep: (path: string) => SetupStep;
  isLoginHost: (host: string) => boolean;
  isCodeWanted: (output: string) => boolean;
  isValidCode: (code: string) => boolean;
  usage?: (path: string) => Promise<AgentQuota[]>;
};
