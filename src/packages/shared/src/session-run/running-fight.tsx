import { useLingui } from '@lingui/react/macro';
import { Dices, Flag, Play, SkipForward, UserPlus } from 'lucide-react';
import { useState } from 'react';

import { Button, ButtonVariant, Switch } from '@dm-tool/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { EntryRef } from '../links/entry-ref';
import type { useSessionFight_fight$key } from './__generated__/useSessionFight_fight.graphql';
import { FightActions, FightBar, FightStatus, GroupList } from './fight.styled';
import { FightGroup } from './fight-group';
import {
  activeGroupKey,
  canMoveGroup,
  changeFighter,
  type Fighter,
  groupNameOf,
  moveGroup,
  nextTurn,
  startRounds,
  turnOrder,
  withInitiatives,
} from './fight-order';
import type { FightRules } from './fight-rules';
import { groupsToRoll, rollInitiative } from './roll-initiative';
import { useEndSessionFightMutation } from './use-end-session-fight-mutation';
import { useReopenSessionFightMutation } from './use-reopen-session-fight-mutation';
import { useSessionFight } from './use-session-fight';

type RunningFightProps = {
  sessionId: string;
  encounter: { readonly id: string; readonly title: string };
  fight: useSessionFight_fight$key;
  rules: FightRules;
  hasNewCombatants: (fighters: readonly Fighter[]) => boolean;
  isStarting: boolean;
  onAddCombatants: () => void;
  referenceOf: (fighter: Fighter) => EntryRef | null;
};

export function RunningFight({
  sessionId,
  encounter,
  fight: fightRef,
  rules,
  hasNewCombatants,
  isStarting,
  onAddCombatants,
  referenceOf,
}: RunningFightProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [withCharacters, setWithCharacters] = useState(false);
  const { fight, change, isSaving } = useSessionFight(sessionId, encounter.id, fightRef);
  const end = useEndSessionFightMutation();
  const reopen = useReopenSessionFightMutation();
  const { round, fighters } = fight;
  const groups = turnOrder(fighters);
  const active = round > 0 ? activeGroupKey(fight) : null;
  const activeGroup = groups.find(({ key }) => key === active);
  const activeName = activeGroup ? groupNameOf(activeGroup.fighters) : null;
  const dice = rules.initiative?.dice;
  const toRoll = groupsToRoll(fighters, withCharacters);
  const isComplete = groups.every(({ initiative }) => initiative !== null);

  const roll = (expression: string) => {
    const rolled = rollInitiative(fighters, { dice: expression, withCharacters });
    change((current) => withInitiatives(current, rolled));
  };

  const takeOut = ({ id }: Fighter, label: string) => {
    change((current) => changeFighter(current, id, (fighter) => ({ ...fighter, isOut: true })));
    showUndo({
      title: t`${label} is out of the fight`,
      onUndo: () => change((current) => changeFighter(current, id, (fighter) => ({ ...fighter, isOut: false }))),
    });
  };

  const endFight = async () => {
    const input = { id: sessionId, encounterId: encounter.id };

    try {
      await end.execute({ input });
      showUndo({
        title: t`Ended ${encounter.title}`,
        onUndo: () => void reopen.execute({ input }).catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <FightBar>
        <FightStatus role="status">
          {round === 0 ? t`Preparation` : activeName ? t`Round ${round} · ${activeName}` : t`Round ${round}`}
        </FightStatus>
        <FightActions>
          {round === 0 && dice && (
            <>
              <Switch label={t`Roll for characters too`} checked={withCharacters} onCheckedChange={setWithCharacters} />
              <Button iconStart={<Dices aria-hidden />} disabled={toRoll.length === 0} onClick={() => roll(dice)}>
                {toRoll.some(({ initiative }) => initiative === null) ? t`Roll initiative` : t`Roll again`}
              </Button>
            </>
          )}
          {hasNewCombatants(fighters) && (
            <Button iconStart={<UserPlus aria-hidden />} disabled={isSaving || isStarting} onClick={onAddCombatants}>
              {t`Add new combatants`}
            </Button>
          )}
          <Button
            iconStart={<Flag aria-hidden />}
            disabled={isSaving || end.isProcessing}
            onClick={() => void endFight()}
          >
            {t`End fight`}
          </Button>
          {round === 0 ? (
            <Button
              variant={isComplete ? ButtonVariant.Primary : ButtonVariant.Secondary}
              iconStart={<Play aria-hidden />}
              disabled={fighters.length === 0}
              onClick={() => change(startRounds)}
            >
              {t`Start round 1`}
            </Button>
          ) : (
            <Button
              variant={ButtonVariant.Primary}
              iconStart={<SkipForward aria-hidden />}
              onClick={() => change(nextTurn)}
            >
              {t`Next turn`}
            </Button>
          )}
        </FightActions>
      </FightBar>
      <GroupList aria-label={t`Order of initiative`}>
        {groups.map((group) => (
          <FightGroup
            key={group.key}
            group={group}
            round={round}
            isActive={group.key === active}
            canMoveUp={group.initiative !== null && canMoveGroup(groups, group.key, -1)}
            canMoveDown={group.initiative !== null && canMoveGroup(groups, group.key, 1)}
            rules={rules}
            referenceOf={referenceOf}
            onInitiative={(initiative) =>
              change((current) => withInitiatives(current, new Map([[group.key, initiative]])))
            }
            onMove={(offset) => change((current) => moveGroup(current, group.key, offset))}
            onChangeFighter={(id, update) => change((current) => changeFighter(current, id, update))}
            onTakeOut={takeOut}
          />
        ))}
      </GroupList>
    </>
  );
}
