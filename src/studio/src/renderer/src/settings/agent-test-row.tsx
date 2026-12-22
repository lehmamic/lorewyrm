import { useLingui } from '@lingui/react/macro';
import { Timer } from 'lucide-react';

import { Alert, Button, SettingRow, Tone } from '@lorewyrm/design-system';

import type { AgentTestResult } from '../../../preload/agent-api';
import { useAgentStore } from '../agent/agent-store-context';
import { useFailureText } from '../agent/use-agent-texts';
import type { AgentRowProps } from './agent-details';
import { RowDetail } from './agent-settings.styled';
import { useAgentAction } from './use-agent-action';

export function AgentTestRow({ agent: { id, program }, job }: AgentRowProps) {
  const { t, i18n } = useLingui();
  const store = useAgentStore();
  const failureText = useFailureText();
  const { run, isRunning, result } = useAgentAction<AgentTestResult>();
  const seconds = i18n.number((result?.durationMs ?? 0) / 1_000, { maximumFractionDigits: 1 });

  return (
    <>
      <SettingRow label={t`Test connection`} hint={t`Asks the model for a single word. Uses a little of your quota.`}>
        <Button
          iconStart={<Timer aria-hidden />}
          isLoading={isRunning}
          disabled={job?.isRunning}
          onClick={() => run(() => store.api.test(id))}
        >
          {t`Test`}
        </Button>
      </SettingRow>
      {result && (
        <RowDetail>
          <Alert
            tone={result.failure ? Tone.Danger : Tone.Success}
            description={
              result.failure ? failureText(result.failure) : t`${program} answered after ${seconds} seconds.`
            }
          />
        </RowDetail>
      )}
    </>
  );
}
