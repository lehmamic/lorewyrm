import { useLingui } from '@lingui/react/macro';

import { Alert, SettingsSection, Tone } from '@dm-tool/design-system';

import { type AgentSettings, AgentState, type AgentView, type SetupJob } from '../../../preload/agent-api';
import { AgentLoginRow } from './agent-login-row';
import { AgentModelRows } from './agent-model-rows';
import { AgentProgramRow } from './agent-program-row';
import { RowDetail } from './agent-settings.styled';
import { AgentTestRow } from './agent-test-row';
import { AgentUsageRow } from './agent-usage-row';

export type AgentRowProps = { agent: AgentView; job: SetupJob | null };

export type AgentDetailsProps = AgentRowProps & { id: string; onChange: (settings: AgentSettings) => void };

export function AgentDetails({ id, agent, job, onChange }: AgentDetailsProps) {
  const { t } = useLingui();
  const { label, program, state, hasUsage, canWorkWithoutFiles } = agent;
  const isReady = state === AgentState.Ready;

  return (
    <div id={id}>
      <SettingsSection title={label}>
        <AgentProgramRow agent={agent} job={job} />
        {(isReady || state === AgentState.LoggedOut) && <AgentLoginRow agent={agent} job={job} />}
        {isReady && canWorkWithoutFiles && <AgentTestRow agent={agent} job={job} />}
        {isReady && hasUsage && <AgentUsageRow agent={agent} job={job} />}
        {!canWorkWithoutFiles && (
          <RowDetail>
            <Alert
              tone={Tone.Info}
              title={t`Only for campaigns you lead`}
              description={t`On this system nothing reliably keeps ${program} away from your files. Sessions as a player and the small jobs need Claude here.`}
            />
          </RowDetail>
        )}
        <AgentModelRows agent={agent} onChange={onChange} />
      </SettingsSection>
    </div>
  );
}
