import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Alert, Select, SettingRow, Switch, Tone } from '@lorewyrm/design-system';

import {
  AgentFileAccess,
  agentFileAccesses,
  AgentId,
  type AgentSettings,
  type AgentView,
} from '../../../preload/agent-api';
import { RowDetail } from './agent-settings.styled';

export type AgentAccessRowsProps = { agent: AgentView; onChange: (settings: AgentSettings) => void };

export function AgentAccessRows({ agent, onChange }: AgentAccessRowsProps) {
  const { t } = useLingui();
  const filesLabelId = useId();
  const webLabelId = useId();
  const { id, program, canWorkWithoutFiles, settings } = agent;
  const { files, hasWeb } = settings;
  const fileTexts: Record<AgentFileAccess, string> = {
    off: t`Off`,
    read: t`Read`,
    write: t`Read and write`,
  };

  return (
    <>
      <SettingRow
        label={t`Access to files`}
        hint={t`Files anywhere on this computer. Counts from the next session on.`}
        labelId={filesLabelId}
      >
        <Select
          aria-labelledby={filesLabelId}
          value={files}
          onValueChange={(value) => onChange({ ...settings, files: value as AgentFileAccess })}
          options={agentFileAccesses.map((value) => ({ value, label: fileTexts[value] }))}
        />
      </SettingRow>
      {!canWorkWithoutFiles && (
        <RowDetail>
          <Alert
            tone={Tone.Info}
            title={t`Needs access to files on this system`}
            description={t`Nothing here reliably keeps ${program} away from your files. A session needs “Read” or “Read and write”, and the small jobs need Claude.`}
          />
        </RowDetail>
      )}
      {id === AgentId.Codex && files !== AgentFileAccess.Off && (
        <RowDetail>
          <Alert
            tone={Tone.Info}
            title={t`${program} reads every file without asking`}
            description={
              files === AgentFileAccess.Write
                ? t`Before it changes files outside of ~/.lorewyrm it asks you. A command you approve can also use the network.`
                : t`It cannot be limited to single folders. It cannot change any files.`
            }
          />
        </RowDetail>
      )}
      <SettingRow
        label={t`Web`}
        hint={t`Search the web and read pages. Counts from the next session on.`}
        labelId={webLabelId}
      >
        <Switch
          aria-labelledby={webLabelId}
          checked={hasWeb}
          onCheckedChange={(checked) => onChange({ ...settings, hasWeb: checked })}
        />
      </SettingRow>
    </>
  );
}
