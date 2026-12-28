import { useLingui } from '@lingui/react/macro';
import { MapPinned, Swords, UserRound, Users } from 'lucide-react';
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
        title: t`Go to the encounter`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <Swords aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => show(RunTab.Initiative),
      },
      {
        id: 'session.npcs',
        title: t`Go to the NPCs of the scene`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <Users aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => show(RunTab.Npcs),
      },
      {
        id: 'session.characters',
        title: t`Go to the characters of the session`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Show,
        icon: <UserRound aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => show(RunTab.Characters),
      },
    ],
    [show, t],
  );
  useRegisterAppCommands(commands);
}
