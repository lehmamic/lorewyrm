import {
  type AgentAccess,
  AgentEffort,
  agentEfforts,
  AgentFileAccess,
  agentFileAccesses,
  AgentId,
  agentIds,
  type AgentSettings,
  AgentState,
  modelNamePattern,
} from '../../preload/agent-api';
import { objectOf } from './json-fields';

export const isAgentId = (value: unknown): value is AgentId => agentIds.includes(value as AgentId);

const isAgentEffort = (value: unknown): value is AgentEffort => agentEfforts.includes(value as AgentEffort);

export const isModelName = (value: unknown): value is string =>
  typeof value === 'string' && modelNamePattern.test(value);

const isFileAccess = (value: unknown): value is AgentFileAccess => agentFileAccesses.includes(value as AgentFileAccess);

export const noAccess: AgentAccess = { files: AgentFileAccess.Off, hasWeb: false };

export function cleanAccess(value: unknown): AgentAccess {
  const { files, hasWeb } = objectOf(value);
  return { files: isFileAccess(files) ? files : AgentFileAccess.Off, hasWeb: hasWeb === true };
}

function cleanOne(value: unknown): AgentSettings | null {
  const raw = value as Partial<AgentSettings> | null;
  if (typeof raw !== 'object' || !isAgentId(raw?.id)) {
    return null;
  }
  return {
    id: raw.id,
    isEnabled: raw.isEnabled !== false,
    ...cleanAccess(raw),
    ...(isModelName(raw.model) ? { model: raw.model } : {}),
    ...(isAgentEffort(raw.effort) ? { effort: raw.effort } : {}),
  };
}

export function cleanAgentSettings(value: unknown): AgentSettings[] {
  const known = (Array.isArray(value) ? value : []).map(cleanOne).filter((settings) => settings !== null);
  const all = [...known, ...agentIds.map((id) => ({ id, isEnabled: true, ...noAccess }))];
  return all.filter((settings, index) => all.findIndex(({ id }) => id === settings.id) === index);
}

export function chooseAgent(
  settings: readonly AgentSettings[],
  stateOf: (id: AgentId) => AgentState,
  isSuitable: (id: AgentId) => boolean = () => true,
): AgentId | null {
  return (
    settings.find(({ id, isEnabled }) => isEnabled && stateOf(id) === AgentState.Ready && isSuitable(id))?.id ?? null
  );
}
