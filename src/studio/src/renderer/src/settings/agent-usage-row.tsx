import { useLingui } from '@lingui/react/macro';
import { Gauge } from 'lucide-react';

import { Alert, Button, SettingRow, Tone } from '@lorewyrm/design-system';

import type { AgentQuota } from '../../../preload/agent-api';
import { useAgentStore } from '../agent/agent-store-context';
import type { AgentRowProps } from './agent-details';
import { RowDetail } from './agent-settings.styled';
import { useAgentAction } from './use-agent-action';

export function AgentUsageRow({ agent: { id }, job }: AgentRowProps) {
  const { t, i18n } = useLingui();
  const store = useAgentStore();
  const { run, isRunning, result } = useAgentAction<AgentQuota[]>();
  const quotas = result?.map(({ name, remaining }) => `${name} ${i18n.number(remaining, { style: 'percent' })}`);

  return (
    <>
      <SettingRow label={t`Quota`} hint={t`How much of your account is left.`}>
        <Button
          iconStart={<Gauge aria-hidden />}
          isLoading={isRunning}
          disabled={job?.isRunning}
          onClick={() => run(() => store.api.usage(id))}
        >
          {t`Show quota`}
        </Button>
      </SettingRow>
      {quotas && (
        <RowDetail>
          <Alert tone={Tone.Info} description={quotas.join(', ') || t`The account reports no quota.`} />
        </RowDetail>
      )}
    </>
  );
}
