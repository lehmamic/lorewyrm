import { Circle, CircleCheck } from 'lucide-react';
import { Toggle } from 'radix-ui';
import type { ReactNode } from 'react';

import { VisuallyHidden } from '../core/visually-hidden';
import { Stat } from './stat';
import { StatHint, StatLabel, StatToggleButton, StatToggleCard, StatToggleMark } from './stat.styled';

export type StatToggleProps = {
  label: string;
  shownLabel?: ReactNode;
  isPressed: boolean;
  stateLabel: string;
  onPressedChange?: (isPressed: boolean) => void;
};

export function StatToggle({ label, shownLabel = label, isPressed, stateLabel, onPressedChange }: StatToggleProps) {
  const mark = (
    <StatToggleMark aria-hidden $isPressed={isPressed}>
      {isPressed ? <CircleCheck /> : <Circle />}
    </StatToggleMark>
  );

  if (!onPressedChange) {
    return <Stat label={shownLabel} value={mark} hint={stateLabel} />;
  }
  return (
    <StatToggleCard $isPressed={isPressed}>
      <StatLabel $hasAction>{shownLabel}</StatLabel>
      <Toggle.Root asChild pressed={isPressed} onPressedChange={onPressedChange}>
        <StatToggleButton type="button">
          <VisuallyHidden>{label}</VisuallyHidden>
          {mark}
          <StatHint aria-hidden>{stateLabel}</StatHint>
        </StatToggleButton>
      </Toggle.Root>
    </StatToggleCard>
  );
}
