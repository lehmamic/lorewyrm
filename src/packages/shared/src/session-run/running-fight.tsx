import { useLingui } from '@lingui/react/macro';
import { Dices, Flag, Gem, Play, SkipForward } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';

import { Button, ButtonVariant, Switch, Text, TextColor } from '@lorewyrm/design-system';

import { CharacterStatus } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import type { EntryRef } from '../links/entry-ref';
import { AddCombatantsDialog } from './add-combatants-dialog';
import { FightActions, FightBar, FightStatus, GroupList } from './fight.styled';
import { FightGroup } from './fight-group';
import { type HazardControlsOfFight, hazardElementId } from './fight-hazards';
import {
  activeGroupKey,
  canMoveGroup,
  changeFighter,
  type Fighter,
  groupNameOf,
  moveGroup,
  nextTurn,
  removeFighters,
  startRounds,
  takeOut,
  turnOrder,
  undoRemove,
  undoTakeOut,
  withInitiatives,
} from './fight-order';
import type { FightRules } from './fight-rules';
import { fighterElementId } from './fighter-row';
import { isInFight, type LineUpCharacter } from './line-up';
import { NpcVitalsProvider } from './npc-vitals-context';
import { groupsToRoll, rollGroup, rollInitiative } from './roll-initiative';
import { useAddSessionFightersMutation } from './use-add-session-fighters-mutation';
import { useEndSessionFightMutation } from './use-end-session-fight-mutation';
import type { LineUpSources } from './use-line-up-sources';
import { useNextTurnCommand } from './use-next-turn-command';
import { useReopenSessionFightMutation } from './use-reopen-session-fight-mutation';
import type { FightState } from './use-session-fights';

type RunningFightProps = {
  sessionId: string;
  encounter: { readonly id: string; readonly title: string };
  state: FightState;
  rules: FightRules;
  party: readonly LineUpCharacter[];
  sources: LineUpSources;
  referenceOf: (fighter: Fighter) => EntryRef | null;
  isLootShown: boolean;
  onShowLoot: (isShown: boolean) => void;
  renderLoot: (id: string) => ReactNode;
  hazards: (controls: HazardControlsOfFight) => ReactNode;
};

export function RunningFight({
  sessionId,
  encounter,
  state,
  rules,
  party,
  sources,
  referenceOf,
  isLootShown,
  onShowLoot,
  renderLoot,
  hazards,
}: RunningFightProps) {
  const { t } = useLingui();
  const lootId = useId();
  const { fight, change, isSaving } = state;
  const statusRef = useRef<HTMLParagraphElement>(null);
  const { characterName } = useCharacterLabels();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [withCharacters, setWithCharacters] = useState(false);
  const end = useEndSessionFightMutation();
  const adding = useAddSessionFightersMutation();
  const { locale } = useLocale();
  const reopen = useReopenSessionFightMutation();
  useNextTurnCommand({ fight, change });
  const { round, fighters } = fight;
  const groups = turnOrder(fighters);
  const active = round > 0 ? activeGroupKey(fight) : null;
  const activeGroup = groups.find(({ key }) => key === active);
  const activeName = activeGroup ? groupNameOf(activeGroup.fighters) : null;
  const dice = rules.initiative?.dice;
  const toRoll = groupsToRoll(fighters, withCharacters);
  const absent = party
    .filter((character) => character.status === CharacterStatus.Active && !isInFight(fighters, character))
    .map(({ name }) => characterName(name))
    .join(', ');
  const isComplete = groups.every(({ initiative }) => initiative !== null);

  const roll = (expression: string) => {
    const rolled = rollInitiative(fighters, { dice: expression, withCharacters });
    change((current) => withInitiatives(current, rolled));
  };

  const takeOutWithUndo = ({ id }: Fighter, label: string) => {
    const after = takeOut(fight, id);
    change((current) => takeOut(current, id));
    showUndo({
      title: t`${label} is out of the fight`,
      onUndo: () => change((current) => undoTakeOut(current, id, fight, after)),
    });
  };

  const removeWithUndo = (removed: readonly Fighter[], label: string) => {
    const ids = removed.map(({ id }) => id);
    const order = groups.flatMap((group) => group.fighters.map(({ id }) => id));
    const isStaying = (id: string) => !ids.includes(id);
    const last = order.findLastIndex((id) => ids.includes(id));
    const neighbour = order.slice(last).find(isStaying) ?? order.findLast(isStaying);
    const hazardId = removed[0]?.hazardId;
    // A waiting hazard is not in the order, so its card is next to it
    const next =
      last < 0 && hazardId
        ? document.getElementById(hazardElementId(hazardId))
        : neighbour
          ? document.getElementById(fighterElementId(neighbour))
          : null;
    // The button under the focus goes away with the row
    (next ?? statusRef.current)?.focus();

    const after = removeFighters(fight, ids);
    change((current) => removeFighters(current, ids));
    showUndo({
      title: t`Removed ${label} from the fight`,
      onUndo: () => change((current) => undoRemove(current, ids, fight, after)),
    });
  };

  const addHazard = (hazardId: string) =>
    void state
      .write(() =>
        adding.execute({
          input: {
            id: sessionId,
            encounterId: encounter.id,
            characterIds: [],
            combatants: [],
            hazardIds: [hazardId],
            locale,
          },
        }),
      )
      .catch(showError);

  const endFight = async () => {
    const input = { id: sessionId, encounterId: encounter.id };

    try {
      // The fight keeps the values of its NPCs, so what they took is saved first
      await state.write(() => end.execute({ input }));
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
        <FightStatus ref={statusRef} role="status" tabIndex={-1}>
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
          <Button
            iconStart={<Gem aria-hidden />}
            aria-expanded={isLootShown}
            aria-controls={isLootShown ? lootId : undefined}
            onClick={() => onShowLoot(!isLootShown)}
          >
            {t`Loot`}
          </Button>
          <AddCombatantsDialog
            sessionId={sessionId}
            encounterId={encounter.id}
            party={party}
            sources={sources}
            state={state}
          />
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
              disabled={groups.length === 0}
              onClick={() => change(nextTurn)}
            >
              {t`Next turn`}
            </Button>
          )}
        </FightActions>
      </FightBar>
      {isLootShown && renderLoot(lootId)}
      {round === 0 && absent && <Text color={TextColor.Muted}>{t`Not in this fight: ${absent}`}</Text>}
      {fighters.length === 0 && <Text color={TextColor.Muted}>{t`Nobody is in this fight any more.`}</Text>}
      {fighters.length > 0 && groups.length === 0 && (
        <Text color={TextColor.Muted}>
          {t`Nobody is in the initiative. Put a hazard into it, or add somebody to the fight.`}
        </Text>
      )}
      <NpcVitalsProvider value={state.npcs}>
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
              onTakeOut={takeOutWithUndo}
              onRemove={removeWithUndo}
              onRoll={
                dice
                  ? () => {
                      const initiative = rollGroup(group, dice);
                      change((current) => withInitiatives(current, new Map([[group.key, initiative]])));
                    }
                  : null
              }
            />
          ))}
        </GroupList>
      </NpcVitalsProvider>
      {hazards({
        round,
        rules,
        isAdding: isSaving || adding.isProcessing,
        onAdd: addHazard,
        onInitiative: (copies, initiative) =>
          change((current) => withInitiatives(current, new Map(copies.map(({ groupKey }) => [groupKey, initiative])))),
        onChangeFighter: (id, update) => change((current) => changeFighter(current, id, update)),
        onTakeOut: takeOutWithUndo,
        onRemove: removeWithUndo,
      })}
    </>
  );
}
