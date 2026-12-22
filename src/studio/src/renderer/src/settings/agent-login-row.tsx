import { useLingui } from '@lingui/react/macro';
import { ExternalLink, KeyRound } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Button, ButtonVariant, Field, Input, SettingRow } from '@lorewyrm/design-system';

import { AgentId, AgentState, SetupJobKind } from '../../../preload/agent-api';
import { useAgentStore } from '../agent/agent-store-context';
import type { AgentRowProps } from './agent-details';
import { AgentJobStatus } from './agent-job-status';
import { InlineForm, RowDetail, RowValue } from './agent-settings.styled';
import { useAgentAction } from './use-agent-action';

export function AgentLoginRow({ agent, job }: AgentRowProps) {
  const { t } = useLingui();
  const store = useAgentStore();
  const action = useAgentAction();
  const [code, setCode] = useState('');
  const [isCodeRefused, setIsCodeRefused] = useState(false);
  const { id, program, state, account, isLoginUnknown } = agent;
  const isLoggedOut = state === AgentState.LoggedOut;
  const ownJob = job?.agentId === id && job.kind === SetupJobKind.Login ? job : null;

  function loginText() {
    if (isLoggedOut) {
      return t`Not logged in`;
    }
    return isLoginUnknown ? t`Cannot be checked` : (account ?? t`Logged in`);
  }

  function sendCode(event: FormEvent) {
    event.preventDefault();
    void store.api.sendLoginCode(code).then((isSent) => {
      setIsCodeRefused(!isSent);
      if (isSent) {
        setCode('');
      }
    });
  }

  return (
    <>
      <SettingRow
        label={t`Login`}
        hint={
          id === AgentId.Claude
            ? t`The Studio uses the login of Claude Code on this computer.`
            : t`${program} gets its own login for the Studio, so your settings for other work stay out of it.`
        }
      >
        <RowValue>{loginText()}</RowValue>
        {isLoggedOut && (
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<KeyRound aria-hidden />}
            disabled={job?.isRunning || action.isRunning}
            onClick={() => action.run(() => store.api.login(id))}
          >
            {t`Log in`}
          </Button>
        )}
      </SettingRow>
      {ownJob && (ownJob.isRunning || ownJob.error) && (
        <RowDetail>
          <AgentJobStatus job={ownJob} program={program} />
          {ownJob.isRunning && (
            <RowValue>{t`Log in on the page in your browser. The Studio notices when you are done.`}</RowValue>
          )}
          {ownJob.isRunning && ownJob.hasLoginPage && (
            <Button iconStart={<ExternalLink aria-hidden />} onClick={() => void store.api.openLoginPage()}>
              {t`Open the login page`}
            </Button>
          )}
          {ownJob.isRunning && ownJob.isCodeWanted && (
            <InlineForm onSubmit={sendCode}>
              <Field
                label={t`Code from the login page`}
                description={t`Only needed when the page shows one.`}
                error={isCodeRefused ? t`This does not look like a login code.` : undefined}
              >
                <Input value={code} autoComplete="off" onChange={(event) => setCode(event.target.value)} />
              </Field>
              <Button type="submit" disabled={!code.trim()}>
                {t`Send`}
              </Button>
            </InlineForm>
          )}
        </RowDetail>
      )}
    </>
  );
}
