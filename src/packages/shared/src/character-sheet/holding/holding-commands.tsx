import { useLingui } from '@lingui/react/macro';
import { CalendarCheck, CalendarPlus, Plus } from 'lucide-react';
import { useMemo } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../../app-commands/app-command';
import { useRegisterAppCommands } from '../../app-commands/app-commands-context';

export type HoldingCommandsProps = {
  name: string;
  isDue: boolean;
  // Null for who may not call a turn.
  onCall: (() => void) | null;
  onAdd: () => void;
  onTake: () => void;
};

export function HoldingCommands({ name, isDue, onAdd, onTake, onCall }: HoldingCommandsProps) {
  const { t } = useLingui();
  const commands = useMemo((): AppCommand[] => {
    const command = { section: AppCommandSection.Character, effect: AppCommandEffect.Change, parameters: noParameters };
    return [
      {
        ...command,
        id: 'character.holding.add',
        title: t`${name}: add a facility`,
        icon: <Plus aria-hidden />,
        isAvailable: true,
        run: onAdd,
      },
      {
        ...command,
        id: 'character.holding.take-turn',
        title: t`${name}: take the turn`,
        icon: <CalendarCheck aria-hidden />,
        isAvailable: isDue,
        run: onTake,
      },
      {
        ...command,
        id: 'character.holding.call-turn',
        title: t`${name}: call a turn`,
        icon: <CalendarPlus aria-hidden />,
        isAvailable: onCall !== null,
        run: () => onCall?.(),
      },
    ];
  }, [isDue, name, onAdd, onCall, onTake, t]);
  useRegisterAppCommands(commands);
  return null;
}
