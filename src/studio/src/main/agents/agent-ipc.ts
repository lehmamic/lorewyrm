import {
  type AgentImageRequest,
  type AgentImageShape,
  agentImageShapes,
  type AgentJobKind,
  agentJobKinds,
  type AgentJobRequest,
  maximumPromptLength,
  type StartSessionRequest,
  type TerminalSize,
} from '../../preload/agent-api';
import { isViewContext } from './agent-context';
import { isAgentId } from './agent-settings';
import { isSessionId } from './session-folders';
import type { StudioAgents } from './studio-agents';

export type HandleIpc = (channel: string, handler: (...args: unknown[]) => unknown) => void;

const maximumInputLength = 100_000;
const maximumSettingsLength = 10;

function valid<T>(value: unknown, isValid: (candidate: unknown) => candidate is T): T {
  if (!isValid(value)) {
    throw new Error('Invalid agent request.');
  }
  return value;
}

const isText =
  (maximum: number) =>
  (value: unknown): value is string =>
    typeof value === 'string' && value.length <= maximum;

const isLocale = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(value);

const isCount = (value: unknown) => Number.isInteger(value) && Number(value) >= 2 && Number(value) <= 1_000;

function isSize(value: unknown): value is TerminalSize {
  const size = value as TerminalSize | null;
  return isCount(size?.columns) && isCount(size?.rows);
}

function isStartRequest(value: unknown): value is StartSessionRequest {
  const request = value as StartSessionRequest | null;
  return (
    isViewContext(request?.context) &&
    isLocale(request.locale) &&
    isSize(request.size) &&
    (request.prompt === undefined || (isText(maximumPromptLength)(request.prompt) && request.prompt.trim() !== ''))
  );
}

function isJobRequest(value: unknown): value is AgentJobRequest {
  const request = value as AgentJobRequest | null;
  return (
    agentJobKinds.includes(request?.kind as AgentJobKind) && isViewContext(request?.context) && isLocale(request.locale)
  );
}

function isImageRequest(value: unknown): value is AgentImageRequest {
  const request = value as AgentImageRequest | null;
  return (
    agentImageShapes.includes(request?.shape as AgentImageShape) &&
    isText(maximumPromptLength)(request?.prompt) &&
    request.prompt.trim() !== ''
  );
}

const isList = (value: unknown): value is unknown[] => Array.isArray(value) && value.length <= maximumSettingsLength;

export function registerAgentIpc(handle: HandleIpc, agents: StudioAgents): void {
  const on = (name: string, handler: (...args: unknown[]) => unknown) =>
    handle(`studio:agents:${name}`, async (...args) => {
      await agents.whenReady();
      return handler(...args);
    });
  const { setups, sessions } = agents;

  on('view', () => agents.view());
  on('check', () => agents.check());
  on('install', (id) => setups.install(valid(id, isAgentId)));
  on('update', (id) => setups.update(valid(id, isAgentId)));
  on('login', (id) => setups.login(valid(id, isAgentId)));
  on('send-login-code', (code) => setups.sendLoginCode(valid(code, isText(maximumPromptLength))));
  on('open-login-page', () => setups.openLoginPage());
  on('cancel-setup', () => setups.cancel());
  on('save-settings', (settings) => agents.saveSettings(valid(settings, isList) as never));
  on('test', (id) => agents.test(valid(id, isAgentId)));
  on('usage', (id) => setups.usage(valid(id, isAgentId)));

  on('sessions:list', () => sessions.list());
  on('sessions:start', (request) => sessions.start(valid(request, isStartRequest)));
  on('sessions:resume', (id, size, locale) =>
    sessions.resume(valid(id, isSessionId), valid(size, isSize), valid(locale, isLocale)),
  );
  on('sessions:write', (id, data) => sessions.write(valid(id, isSessionId), valid(data, isText(maximumInputLength))));
  on('sessions:insert-context', (id, context) =>
    sessions.insertContext(valid(id, isSessionId), valid(context, isViewContext)),
  );
  on('sessions:resize', (id, size) => sessions.resize(valid(id, isSessionId), valid(size, isSize)));
  on('sessions:close', (id) => sessions.close(valid(id, isSessionId)));
  on('sessions:remove', (id) => sessions.remove(valid(id, isSessionId)));
  on('sessions:restore', (id) => sessions.restore(valid(id, isSessionId)));
  on('sessions:output', (id) => sessions.output(valid(id, isSessionId)));

  on('jobs:run', (request) => agents.runJob(valid(request, isJobRequest)));
  on('jobs:make-image', (request) => agents.makeImage(valid(request, isImageRequest)));
  on('jobs:cancel', () => agents.cancelJob());
}
