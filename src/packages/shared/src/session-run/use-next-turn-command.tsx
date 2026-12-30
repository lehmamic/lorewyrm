import { useLingui } from '@lingui/react/macro';
import { SkipForward } from 'lucide-react';
import { useMemo } from 'react';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useUndoToast } from '../feedback/use-undo-toast';
import { activeGroupKey, groupNameOf, nextTurn, turnOrder, undoTurn } from './fight-order';
import type { FightState } from './use-session-fights';

export function useNextTurnCommand({ fight, change }: Pick<FightState, 'fight' | 'change'>) {
  const { t } = useLingui();
  const showUndo = useUndoToast();

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'initiative.next',
        title: t`Next turn`,
        section: AppCommandSection.Page,
        effect: AppCommandEffect.Play,
        icon: <SkipForward aria-hidden />,
        parameters: noParameters,
        isAvailable: fight.round > 0 && turnOrder(fight.fighters).length > 0,
        run: () => {
          const after = nextTurn(fight);
          const key = activeGroupKey(after);
          const group = turnOrder(after.fighters).find((candidate) => candidate.key === key);
          const name = group ? groupNameOf(group.fighters) : '';
          const { round } = after;
          change(nextTurn);
          showUndo({
            title: t`Round ${round} · ${name}`,
            onUndo: () => change((current) => undoTurn(current, fight, after)),
          });
        },
      },
    ],
    [change, fight, showUndo, t],
  );
  useRegisterAppCommands(commands);
}
