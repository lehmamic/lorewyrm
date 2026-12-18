import type { ReactNode } from 'react';

import { Tone } from '../core/tone';
import {
  HitPointBarCurrent,
  HitPointBarHeader,
  HitPointBarLabel,
  HitPointBarMaximum,
  HitPointBarRoot,
  HitPointBarTemporary,
  HitPointBarValues,
} from './hit-point-bar.styled';
import { Progress } from './progress';

export type HitPointBarProps = {
  label: string;
  current: number;
  max: number;
  valueLabel: string;
  isLabelHidden?: boolean;
  temporaryLabel?: string;
  action?: ReactNode;
  className?: string;
};

function toneOf(current: number, max: number): Tone {
  if (current * 4 <= max) {
    return Tone.Danger;
  }
  return current * 2 <= max ? Tone.Warning : Tone.Success;
}

export function HitPointBar({
  label,
  current,
  max,
  valueLabel,
  isLabelHidden = false,
  temporaryLabel,
  action,
  className,
}: HitPointBarProps) {
  return (
    <HitPointBarRoot className={className}>
      <HitPointBarHeader>
        {!isLabelHidden && <HitPointBarLabel>{label}</HitPointBarLabel>}
        <HitPointBarValues>
          <HitPointBarCurrent>{current}</HitPointBarCurrent>
          <HitPointBarMaximum>
            / {max}
            {action}
          </HitPointBarMaximum>
          {temporaryLabel && <HitPointBarTemporary>{temporaryLabel}</HitPointBarTemporary>}
        </HitPointBarValues>
      </HitPointBarHeader>
      <Progress value={current} max={max} label={label} valueLabel={valueLabel} tone={toneOf(current, max)} />
    </HitPointBarRoot>
  );
}
