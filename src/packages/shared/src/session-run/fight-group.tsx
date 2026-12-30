import { useLingui } from '@lingui/react/macro';
import { ArrowDown, ArrowUp, Dices, ListX, Swords } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Badge, Button, ControlSize, IconButton, NumberInput, Tone } from '@lorewyrm/design-system';

import type { EntryRef } from '../links/entry-ref';
import { GroupFighters, GroupRoot, GroupTurn } from './fight.styled';
import { type Fighter, type FightGroup as Group, groupNameOf, isHazard } from './fight-order';
import type { FightRules } from './fight-rules';
import { type ChangeFighter, FighterRow } from './fighter-row';
import { SideBadge } from './side-badge';

const maximumInitiative = 1_000;

type FightGroupProps = {
  group: Group;
  round: number;
  isActive: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  rules: FightRules;
  referenceOf: (fighter: Fighter) => EntryRef | null;
  onInitiative: (initiative: number | null) => void;
  onMove: (offset: -1 | 1) => void;
  onChangeFighter: ChangeFighter;
  onTakeOut: (fighter: Fighter, label: string) => void;
  onRemove: (fighters: readonly Fighter[], label: string) => void;
  onRoll: (() => void) | null;
};

export function FightGroup({
  group: { fighters, initiative },
  round,
  isActive,
  canMoveUp,
  canMoveDown,
  rules,
  referenceOf,
  onInitiative,
  onMove,
  onChangeFighter,
  onTakeOut,
  onRemove,
  onRoll,
}: FightGroupProps) {
  const { t } = useLingui();
  const ref = useRef<HTMLLIElement>(null);
  const groupName = groupNameOf(fighters);
  const isOfHazard = isHazard(fighters[0]!);
  const labelOf = ({ name, number }: Fighter) =>
    number > 1 || fighters.filter((fighter) => fighter.name === name).length > 1 ? `${name} ${number}` : name;

  useEffect(() => {
    if (isActive) {
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isActive]);

  return (
    <GroupRoot
      ref={ref}
      tabIndex={-1}
      $isActive={isActive}
      aria-label={groupName}
      aria-current={isActive ? 'step' : undefined}
    >
      <GroupTurn>
        <NumberInput
          aria-label={t`Initiative of ${groupName}`}
          value={initiative}
          onValueChange={(next) => {
            // An emptied field must not take a hazard out of the order, its own button does that
            if (next !== null || !isOfHazard) {
              onInitiative(
                next === null ? null : Math.max(-maximumInitiative, Math.min(maximumInitiative, Math.round(next))),
              );
            }
          }}
          decrementLabel={t`Less`}
          incrementLabel={t`More`}
        />
        {initiative === null && round >= 1 && <Badge tone={Tone.Warning}>{t`No initiative yet`}</Badge>}
        {initiative === null && onRoll && (
          <Button
            size={ControlSize.Small}
            iconStart={<Dices aria-hidden />}
            aria-label={t`Roll for ${groupName}`}
            onClick={() => {
              // The button goes away with the first value
              ref.current?.focus();
              onRoll();
            }}
          >
            {t`Roll`}
          </Button>
        )}
        {isOfHazard ? <Badge tone={Tone.Warning}>{t`Hazard`}</Badge> : <SideBadge side={fighters[0]!.side} />}
        {isActive && <Badge tone={Tone.Accent} icon={<Swords aria-hidden />}>{t`On turn`}</Badge>}
        {(canMoveUp || canMoveDown) && (
          <span>
            <IconButton
              size={ControlSize.Small}
              label={t`${groupName} acts earlier`}
              icon={<ArrowUp aria-hidden />}
              disabled={!canMoveUp}
              onClick={() => onMove(-1)}
            />
            <IconButton
              size={ControlSize.Small}
              label={t`${groupName} acts later`}
              icon={<ArrowDown aria-hidden />}
              disabled={!canMoveDown}
              onClick={() => onMove(1)}
            />
          </span>
        )}
        {fighters.length > 1 && (
          <IconButton
            size={ControlSize.Small}
            label={t`Remove all: ${groupName}`}
            icon={<ListX aria-hidden />}
            onClick={() => onRemove(fighters, groupName)}
          />
        )}
      </GroupTurn>
      <GroupFighters aria-label={t`Fighters of ${groupName}`}>
        {fighters.map((fighter) => (
          <FighterRow
            key={fighter.id}
            fighter={fighter}
            label={labelOf(fighter)}
            reference={referenceOf(fighter)}
            round={round}
            rules={rules}
            onChange={onChangeFighter}
            onTakeOut={onTakeOut}
            onRemove={onRemove}
          />
        ))}
      </GroupFighters>
    </GroupRoot>
  );
}
