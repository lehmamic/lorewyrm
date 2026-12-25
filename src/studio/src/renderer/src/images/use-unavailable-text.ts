import { useLingui } from '@lingui/react/macro';

import { AgentState, type AgentsView, type AgentView } from '../../../preload/agent-api';

export function useUnavailableText(): (view: AgentsView | null) => string | null {
  const { t } = useLingui();

  const reason = ({ label, state, settings, canWorkWithoutFiles }: AgentView) => {
    if (!canWorkWithoutFiles) {
      return t`${label} can make pictures, but not on this system.`;
    }
    if (!settings.isEnabled) {
      return t`${label} can make pictures, but it is switched off. Switch it on under Settings > Agent.`;
    }
    switch (state) {
      case AgentState.Missing:
        return t`${label} can make pictures, but it is not installed. Install it under Settings > Agent.`;
      case AgentState.TooOld:
        return t`${label} can make pictures, but it is too old. Update it under Settings > Agent.`;
      case AgentState.LoggedOut:
        return t`${label} can make pictures, but it is not logged in. Log in under Settings > Agent.`;
      default:
        return t`${label} can make pictures. It is still being checked.`;
    }
  };

  return (view) => {
    if (!view) {
      return t`The agents are still being checked.`;
    }
    if (view.imageAgentId) {
      return null;
    }
    const able = view.agents.filter((agent) => agent.canMakeImages);
    return able.length > 0 ? able.map(reason).join(' ') : t`None of the agents can make pictures.`;
  };
}
