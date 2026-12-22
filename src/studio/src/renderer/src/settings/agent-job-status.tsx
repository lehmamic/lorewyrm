import { useLingui } from '@lingui/react/macro';

import { Alert, Button, ControlSize, Spinner, Tone } from '@lorewyrm/design-system';

import { type SetupJob, SetupJobError, SetupJobKind } from '../../../preload/agent-api';
import { useAgentStore } from '../agent/agent-store-context';
import { ActionRow, JobOutput, RowValue } from './agent-settings.styled';

export function AgentJobStatus({ job, program }: { job: SetupJob; program: string }) {
  const { t } = useLingui();
  const store = useAgentStore();
  const { isRunning, error, kind } = job;
  const output = job.output.trim();
  const running: Record<SetupJobKind, string> = {
    install: t`Installing ${program}`,
    update: t`Updating ${program}`,
    login: t`Waiting for your login`,
  };
  const errors: Record<SetupJobError, string> = {
    'install-failed': t`The installer stopped with an error. Its output is below.`,
    'not-found-after-install': t`The installer is done, but ${program} cannot be found or does not start.`,
    'update-failed': t`The update stopped with an error. Its output is below.`,
    'still-too-old': t`The update is done, but the version is still too old.`,
    'login-failed': t`The login was not completed.`,
    'too-slow': t`This took too long and was stopped.`,
    cancelled: t`Stopped.`,
  };

  return (
    <>
      {isRunning && (
        <ActionRow>
          <Spinner />
          <RowValue role="status">{running[kind]}</RowValue>
          <Button size={ControlSize.Small} onClick={() => void store.api.cancelSetup()}>
            {t`Stop`}
          </Button>
        </ActionRow>
      )}
      {error && (
        <Alert tone={error === SetupJobError.Cancelled ? Tone.Info : Tone.Danger} description={errors[error]} />
      )}
      {output && kind !== SetupJobKind.Login && (isRunning || error) && (
        <JobOutput tabIndex={0} role="group" aria-label={t`Output`}>
          {output}
        </JobOutput>
      )}
    </>
  );
}
