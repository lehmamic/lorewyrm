import { Circle, CircleCheck } from 'lucide-react';
import { Toggle } from 'radix-ui';

import { Stat } from './stat';
import { StatHint, StatLabel, StatToggleButton, StatToggleMark, StatValue } from './stat.styled';

export type StatToggleProps = {
  label: string;
  isPressed: boolean;
  stateLabel: string;
  onPressedChange?: (isPressed: boolean) => void;
};

export function StatToggle({ label, isPressed, stateLabel, onPressedChange }: StatToggleProps) {
  const mark = (
    <StatToggleMark aria-hidden $isPressed={isPressed}>
      {isPressed ? <CircleCheck /> : <Circle />}
    </StatToggleMark>
  );

  if (!onPressedChange) {
    return <Stat label={label} value={mark} hint={stateLabel} />;
  }
  return (
    <Toggle.Root asChild pressed={isPressed} onPressedChange={onPressedChange}>
      <StatToggleButton type="button">
        <StatLabel $hasAction={false}>{label}</StatLabel>
        <StatValue $hasAction={false} $length={0}>
          {mark}
        </StatValue>
        <StatHint aria-hidden>{stateLabel}</StatHint>
      </StatToggleButton>
    </Toggle.Root>
  );
}
