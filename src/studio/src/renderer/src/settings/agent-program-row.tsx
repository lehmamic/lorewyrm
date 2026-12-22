import { Trans, useLingui } from '@lingui/react/macro';
import { Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { Alert, Button, ButtonVariant, ControlSize, SettingRow, Tone } from '@lorewyrm/design-system';

import { AgentState, SetupJobKind } from '../../../preload/agent-api';
import { useAgentStore } from '../agent/agent-store-context';
import { useStateText } from '../agent/use-agent-texts';
import type { AgentRowProps } from './agent-details';
import { AgentJobStatus } from './agent-job-status';
import { ActionRow, CommandText, RowDetail, RowValue } from './agent-settings.styled';
import { useAgentAction } from './use-agent-action';

export function AgentProgramRow({ agent, job }: AgentRowProps) {
  const { t } = useLingui();
  const store = useAgentStore();
  const stateText = useStateText();
  const action = useAgentAction();
  const [isConfirming, setIsConfirming] = useState(false);
  const { id, program, state, version, minimumVersion, path, problem, installSource, canUpdateInApp } = agent;
  const isBusy = job?.isRunning ?? false;
  const ownJob = job?.agentId === id && job.kind !== SetupJobKind.Login ? job : null;
  const isMissing = state === AgentState.Missing;
  const isTooOld = state === AgentState.TooOld;
  const installed = version ?? '?';
  const command = isMissing ? agent.installCommand : agent.updateCommand;

  return (
    <>
      <SettingRow label={program} hint={path ? t`Found at ${path}` : undefined}>
        <RowValue>{version && !isTooOld ? t`Version ${version}` : stateText(state).text}</RowValue>
        <Button
          iconStart={<RefreshCw aria-hidden />}
          isLoading={action.isRunning || state === AgentState.Checking}
          disabled={isBusy}
          onClick={() => action.run(() => store.check())}
        >
          {t`Check again`}
        </Button>
        {isMissing && !isConfirming && (
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<Download aria-hidden />}
            disabled={isBusy}
            onClick={() => setIsConfirming(true)}
          >
            {t`Install`}
          </Button>
        )}
        {isTooOld && canUpdateInApp && (
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<Download aria-hidden />}
            disabled={isBusy}
            onClick={() => action.run(() => store.api.update(id))}
          >
            {t`Update`}
          </Button>
        )}
      </SettingRow>
      {(isMissing || isTooOld || ownJob) && (
        <RowDetail>
          {isMissing && problem && <RowValue>{t`${program} does not start: ${problem}`}</RowValue>}
          {isTooOld && (
            <RowValue>{t`The Studio needs version ${minimumVersion} or newer. Installed is ${installed}.`}</RowValue>
          )}
          {isMissing && isConfirming && !isBusy && (
            <Alert
              tone={Tone.Info}
              role="group"
              aria-label={t`Install ${program}`}
              title={t`Install ${program} now?`}
              description={t`The Studio downloads the official installer from ${installSource} and runs it. It installs into your user folder and needs no administrator password.`}
            >
              <ActionRow>
                <Button
                  variant={ButtonVariant.Primary}
                  size={ControlSize.Small}
                  onClick={() => {
                    setIsConfirming(false);
                    action.run(() => store.api.install(id));
                  }}
                >
                  {t`Download and install`}
                </Button>
                <Button size={ControlSize.Small} onClick={() => setIsConfirming(false)}>
                  {t`Cancel`}
                </Button>
              </ActionRow>
            </Alert>
          )}
          {ownJob && <AgentJobStatus job={ownJob} program={program} />}
          {(isMissing || isTooOld) && !isBusy && (
            <ActionRow>
              <RowValue>
                {isTooOld && !canUpdateInApp ? (
                  <Trans>Homebrew installed this program. Update it in a terminal:</Trans>
                ) : (
                  <Trans>Or run this in a terminal:</Trans>
                )}
              </RowValue>
              <CommandText>{command}</CommandText>
            </ActionRow>
          )}
        </RowDetail>
      )}
    </>
  );
}
