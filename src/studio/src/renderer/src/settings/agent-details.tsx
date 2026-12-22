import { SettingsSection } from '@lorewyrm/design-system';

import { type AgentSettings, AgentState, type AgentView, type SetupJob } from '../../../preload/agent-api';
import { AgentAccessRows } from './agent-access-rows';
import { AgentLoginRow } from './agent-login-row';
import { AgentModelRows } from './agent-model-rows';
import { AgentProgramRow } from './agent-program-row';
import { AgentTestRow } from './agent-test-row';
import { AgentUsageRow } from './agent-usage-row';

export type AgentRowProps = { agent: AgentView; job: SetupJob | null };

export type AgentDetailsProps = AgentRowProps & { id: string; onChange: (settings: AgentSettings) => void };

export function AgentDetails({ id, agent, job, onChange }: AgentDetailsProps) {
  const { label, state, hasUsage, canWorkWithoutFiles } = agent;
  const isReady = state === AgentState.Ready;

  return (
    <div id={id}>
      <SettingsSection title={label}>
        <AgentProgramRow agent={agent} job={job} />
        {(isReady || state === AgentState.LoggedOut) && <AgentLoginRow agent={agent} job={job} />}
        {isReady && canWorkWithoutFiles && <AgentTestRow agent={agent} job={job} />}
        {isReady && hasUsage && <AgentUsageRow agent={agent} job={job} />}
        <AgentModelRows agent={agent} onChange={onChange} />
        <AgentAccessRows agent={agent} onChange={onChange} />
      </SettingsSection>
    </div>
  );
}
