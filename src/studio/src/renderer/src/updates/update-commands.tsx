import { useLingui } from '@lingui/react/macro';
import { Download, RefreshCw } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';

import { toast, Tone } from '@lorewyrm/design-system';
import {
  type AppCommand,
  AppCommandEffect,
  AppCommandSection,
  noParameters,
  settingsPath,
  useRegisterAppCommands,
} from '@lorewyrm/shared';

import { UpdateState } from '../../../preload/update-api';
import { updateSettingsId } from './update-settings-id';
import { useUpdateState, useUpdateStore } from './update-store-context';
import { useInstallUpdate, useRefusalText } from './use-install-update';

export function UpdateCommands() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const store = useUpdateStore();
  const { view } = useUpdateState();
  const install = useInstallUpdate();
  const refusalText = useRefusalText();
  const isAvailable = view?.isAvailable ?? false;
  const isReady = view?.status.state === UpdateState.Ready;

  useEffect(() => store.connect(), [store]);

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'updates.check',
        title: t`Check for updates`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <RefreshCw aria-hidden />,
        parameters: noParameters,
        isAvailable,
        run: async () => {
          await navigate(settingsPath(updateSettingsId));
          void store.check();
        },
      },
      {
        id: 'updates.install',
        title: t`Restart and update`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Change,
        icon: <Download aria-hidden />,
        parameters: noParameters,
        isAvailable: isReady,
        run: async () => {
          const refusal = await install();
          if (refusal) {
            toast({ title: refusalText(refusal), tone: Tone.Warning });
          }
        },
      },
    ],
    [install, isAvailable, isReady, navigate, refusalText, store, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
