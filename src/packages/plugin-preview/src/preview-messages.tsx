import { useLingui } from '@lingui/react/macro';

import { Alert, Tone } from '@lorewyrm/design-system';

import { BuildOutput } from './preview.styled';
import type { BuildStatus, PluginProblem } from './protocol';

type PreviewMessagesProps = {
  build: BuildStatus | null;
  hasSheet: boolean;
  isConnected: boolean;
  problems: PluginProblem[];
};

export function PreviewMessages({ build, hasSheet, isConnected, problems }: PreviewMessagesProps) {
  const { t } = useLingui();

  return (
    <>
      {!isConnected && (
        <Alert
          tone={Tone.Warning}
          title={t`The preview lost its connection to the command`}
          description={t`Look at the terminal. If the command was started again, open the address that it prints.`}
        />
      )}
      {build?.kind === 'failed' && (
        <Alert
          tone={Tone.Danger}
          title={t`The plugin could not be built`}
          description={hasSheet ? t`The sheet shows the last good build.` : undefined}
        >
          <BuildOutput>{build.message}</BuildOutput>
        </Alert>
      )}
      {problems.map(({ operation, detail }) => (
        <Alert key={`${operation} ${detail}`} tone={Tone.Danger} title={t`The plugin failed in ${operation}`}>
          <BuildOutput>{detail}</BuildOutput>
        </Alert>
      ))}
    </>
  );
}
