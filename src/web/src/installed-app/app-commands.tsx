import { useLingui } from '@lingui/react/macro';
import { Download, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandSection,
  noParameters,
  useRegisterAppCommands,
} from '@lorewyrm/shared';

import { InstallState } from '../service-worker/app-installation';
import { useAppInstallation, useAppUpdatesState, useInstallState } from './app-stores-context';
import { useReload } from './use-reload';

export function InstalledAppCommands() {
  const { t } = useLingui();
  const installation = useAppInstallation();
  const state = useInstallState();
  const { isReady } = useAppUpdatesState();
  const reload = useReload();

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'app.install',
        title: t`Install Lorewyrm`,
        section: AppCommandSection.App,
        effect: AppCommandEffect.Change,
        icon: <Download aria-hidden />,
        parameters: noParameters,
        isAvailable: state === InstallState.Promptable,
        run: () => installation.prompt(),
      },
      {
        id: 'app.reload',
        title: t`Reload with the new version`,
        section: AppCommandSection.App,
        effect: AppCommandEffect.Change,
        icon: <RefreshCw aria-hidden />,
        parameters: noParameters,
        isAvailable: isReady,
        run: () => {
          const refusal = reload();
          if (refusal) {
            toast({ title: refusal, tone: Tone.Warning });
          }
        },
      },
    ],
    [installation, isReady, reload, state, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
