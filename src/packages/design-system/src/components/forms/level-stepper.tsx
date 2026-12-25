import { Minus, Plus } from 'lucide-react';

import { IconButton } from '../core/icon-button';
import { VisuallyHidden } from '../core/visually-hidden';
import { LevelStepperRoot, LevelStepperValue } from './level-stepper.styled';

export type LevelStepperProps = {
  level: number;
  max: number;
  valueLabel: string;
  lowerLabel: string;
  raiseLabel: string;
  onLevelChange: (level: number) => void;
  className?: string;
};

export function LevelStepper({
  level,
  max,
  valueLabel,
  lowerLabel,
  raiseLabel,
  onLevelChange,
  className,
}: LevelStepperProps) {
  const isLowest = level <= 0;
  const isHighest = level >= max;

  return (
    <LevelStepperRoot className={className}>
      <IconButton
        label={lowerLabel}
        tooltip={false}
        icon={<Minus aria-hidden />}
        aria-disabled={isLowest || undefined}
        onClick={() => !isLowest && onLevelChange(level - 1)}
      />
      <LevelStepperValue aria-live="polite" aria-atomic>
        <span aria-hidden>
          {level} / {max}
        </span>
        <VisuallyHidden>{valueLabel}</VisuallyHidden>
      </LevelStepperValue>
      <IconButton
        label={raiseLabel}
        tooltip={false}
        icon={<Plus aria-hidden />}
        aria-disabled={isHighest || undefined}
        onClick={() => !isHighest && onLevelChange(level + 1)}
      />
    </LevelStepperRoot>
  );
}
