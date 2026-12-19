import { Printer } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';

type PrintCommand = { id: string; title: string; path: string | null; section?: AppCommandSection };

export function usePrintCommand({ id, title, path, section = AppCommandSection.GoTo }: PrintCommand) {
  const navigate = useNavigate();
  const commands = useMemo(
    (): AppCommand[] => [
      {
        id,
        title,
        section,
        effect: AppCommandEffect.Show,
        icon: <Printer aria-hidden />,
        parameters: noParameters,
        isAvailable: path !== null,
        run: () => (path ? navigate(path) : undefined),
      },
    ],
    [id, navigate, path, section, title],
  );
  useRegisterAppCommands(commands);
}
