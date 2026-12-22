import { useLingui } from '@lingui/react/macro';
import { ArrowDown, ArrowUp, Swords } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Badge, ControlSize, IconButton, NumberInput, Tone } from '@lorewyrm/design-system';

import type { EntryRef } from '../links/entry-ref';
import { GroupFighters, GroupRoot, GroupTurn } from './fight.styled';
import { type Fighter, FighterSide, type FightGroup as Group, groupNameOf } from './fight-order';
import type { FightRules } from './fight-rules';
import { type ChangeFighter, FighterRow } from './fighter-row';

const maximumInitiative = 1_000;

const sideTones: Record<string, Tone> = {
  [FighterSide.Party]: Tone.Accent,
  [FighterSide.Ally]: Tone.Success,
  [FighterSide.Enemy]: Tone.Danger,
};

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
}: FightGroupProps) {
  const { t } = useLingui();
  const ref = useRef<HTMLLIElement>(null);
  const groupName = groupNameOf(fighters);
  const side = fighters[0]!.side;
  const sideLabels: Record<string, string> = {
    [FighterSide.Party]: t`Party`,
    [FighterSide.Ally]: t`Ally`,
    [FighterSide.Enemy]: t`Enemy`,
  };
  const labelOf = ({ name, number }: Fighter) =>
    fighters.filter((fighter) => fighter.name === name).length > 1 ? `${name} ${number}` : name;

  useEffect(() => {
    if (isActive) {
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isActive]);

  return (
    <GroupRoot ref={ref} $isActive={isActive} aria-label={groupName} aria-current={isActive ? 'step' : undefined}>
      <GroupTurn>
        <NumberInput
          aria-label={t`Initiative of ${groupName}`}
          value={initiative}
          onValueChange={(next) =>
            onInitiative(
              next === null ? null : Math.max(-maximumInitiative, Math.min(maximumInitiative, Math.round(next))),
            )
          }
          decrementLabel={t`Less`}
          incrementLabel={t`More`}
        />
        <Badge tone={sideTones[side]}>{sideLabels[side]}</Badge>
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
          />
        ))}
      </GroupFighters>
    </GroupRoot>
  );
}
