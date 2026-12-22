import { useLingui } from '@lingui/react/macro';
import { Copy, X } from 'lucide-react';

import { Alert, Button, ControlSize, IconButton, Spinner, toast, Tone } from '@lorewyrm/design-system';
import { MarkdownText } from '@lorewyrm/shared';

import { JobBody, JobHeader, JobRoot, JobTitle } from './agent-panel.styled';
import type { AgentJobState } from './agent-store';
import { useAgentStore } from './agent-store-context';
import { useFailureText, useJobText } from './use-agent-texts';

export function AgentJobResult({ job: { kind, title, result } }: { job: AgentJobState }) {
  const { t } = useLingui();
  const store = useAgentStore();
  const jobText = useJobText();
  const failureText = useFailureText();
  const name = title ? `${jobText(kind)}: ${title}` : jobText(kind);

  function copy(text: string) {
    navigator.clipboard.writeText(text).then(
      () => toast({ title: t`Copied` }),
      () => toast({ title: t`Copying failed`, tone: Tone.Danger }),
    );
  }

  return (
    <JobRoot aria-label={name} aria-busy={!result}>
      <JobHeader>
        {!result && <Spinner label={t`The agent is working`} />}
        <JobTitle>{name}</JobTitle>
        {!result && (
          <Button size={ControlSize.Small} onClick={() => void store.cancelJob()}>
            {t`Stop`}
          </Button>
        )}
        {result?.text && (
          <Button size={ControlSize.Small} iconStart={<Copy aria-hidden />} onClick={() => copy(result.text)}>
            {t`Copy`}
          </Button>
        )}
        {result && (
          <IconButton
            label={t`Close result`}
            icon={<X aria-hidden />}
            size={ControlSize.Small}
            onClick={() => store.closeJob()}
          />
        )}
      </JobHeader>
      {result && (
        <JobBody tabIndex={0} role="group" aria-label={t`Result`}>
          {result.failure ? (
            <Alert tone={Tone.Warning} description={failureText(result.failure)} />
          ) : (
            <MarkdownText>{result.text}</MarkdownText>
          )}
        </JobBody>
      )}
    </JobRoot>
  );
}
