import {
  AgentEffort,
  agentEfforts,
  AgentId,
  agentIds,
  type AgentSettings,
  AgentState,
  modelNamePattern,
} from '../../preload/agent-api';

export const isAgentId = (value: unknown): value is AgentId => agentIds.includes(value as AgentId);

const isAgentEffort = (value: unknown): value is AgentEffort => agentEfforts.includes(value as AgentEffort);

export const isModelName = (value: unknown): value is string =>
  typeof value === 'string' && modelNamePattern.test(value);

function cleanOne(value: unknown): AgentSettings | null {
  const raw = value as Partial<AgentSettings> | null;
  if (typeof raw !== 'object' || !isAgentId(raw?.id)) {
    return null;
  }
  return {
    id: raw.id,
    isEnabled: raw.isEnabled !== false,
    ...(isModelName(raw.model) ? { model: raw.model } : {}),
    ...(isAgentEffort(raw.effort) ? { effort: raw.effort } : {}),
  };
}

export function cleanAgentSettings(value: unknown): AgentSettings[] {
  const known = (Array.isArray(value) ? value : []).map(cleanOne).filter((settings) => settings !== null);
  const all = [...known, ...agentIds.map((id) => ({ id, isEnabled: true }))];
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
