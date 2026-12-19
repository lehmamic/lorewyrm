import { useLingui } from '@lingui/react/macro';
import { MapPinned, Swords } from 'lucide-react';
import { useMemo } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { RunTab } from '../routing/app-path';

export function useRunTabCommands(show: (tab: RunTab) => void) {
  const { t } = useLingui();

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'session.scene',
        title: t`Go to the scene`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <MapPinned aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => show(RunTab.Scene),
      },
      {
        id: 'session.initiative',
        title: t`Go to the initiative`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <Swords aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => show(RunTab.Initiative),
      },
    ],
    [show, t],
  );
  useRegisterAppCommands(commands);
}
