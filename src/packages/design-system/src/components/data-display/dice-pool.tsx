import { Dices } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '../core/button';
import { ControlSize } from '../core/control-size';
import { VisuallyHidden } from '../core/visually-hidden';
import {
  DicePoolCount,
  DicePoolDice,
  DicePoolDie,
  DicePoolHeader,
  DicePoolLabel,
  DicePoolResult,
  DicePoolRoot,
  DicePoolText,
} from './dice-pool.styled';

export type DicePoolDieData = { value: number; isHit: boolean };

export type DicePoolProps = {
  label: string;
  shownLabel?: ReactNode;
  count: number;
  countLabel: string;
  rollLabel: string;
  onRoll?: () => void;
  isRolling?: boolean;
  dice?: DicePoolDieData[];
  resultLabel?: string;
  className?: string;
};

export function DicePool({
  label,
  shownLabel = label,
  count,
  countLabel,
  rollLabel,
  onRoll,
  isRolling = false,
  dice = [],
  resultLabel,
  className,
}: DicePoolProps) {
  return (
    <DicePoolRoot role="group" aria-label={label} className={className}>
      <DicePoolHeader>
        <DicePoolText>
          <DicePoolLabel>{shownLabel}</DicePoolLabel>
          <DicePoolCount>{countLabel}</DicePoolCount>
        </DicePoolText>
        {onRoll && (
          <Button size={ControlSize.Small} isLoading={isRolling} disabled={count <= 0} onClick={onRoll}>
            <Dices aria-hidden />
            {rollLabel}
            <VisuallyHidden> {label}</VisuallyHidden>
          </Button>
        )}
      </DicePoolHeader>
      {dice.length > 0 && (
        <DicePoolDice aria-hidden>
          {dice.map((die, index) => (
            <DicePoolDie key={index} $isHit={die.isHit} data-hit={die.isHit || undefined}>
              {die.value}
            </DicePoolDie>
          ))}
        </DicePoolDice>
      )}
      <DicePoolResult aria-live="polite">{resultLabel}</DicePoolResult>
    </DicePoolRoot>
  );
}
