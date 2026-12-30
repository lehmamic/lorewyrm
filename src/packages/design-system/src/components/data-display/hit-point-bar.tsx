import { Shield } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  HitPointBarCurrent,
  HitPointBarHeader,
  HitPointBarLabel,
  HitPointBarMaximum,
  HitPointBarRoot,
  HitPointBarTemporary,
  HitPointBarTemporaryGroup,
  HitPointBarValues,
} from './hit-point-bar.styled';
import { HitPointMeter } from './hit-point-meter';

export type HitPointBarProps = {
  label: string;
  shownLabel?: ReactNode;
  current: number;
  max: number;
  valueLabel: string;
  isLabelHidden?: boolean;
  temporary?: { points: number; label: string; action?: ReactNode };
  action?: ReactNode;
  className?: string;
};

export function HitPointBar({
  label,
  shownLabel = label,
  current,
  max,
  valueLabel,
  isLabelHidden = false,
  temporary,
  action,
  className,
}: HitPointBarProps) {
  return (
    <HitPointBarRoot className={className}>
      <HitPointBarHeader>
        {!isLabelHidden && <HitPointBarLabel>{shownLabel}</HitPointBarLabel>}
        <HitPointBarValues>
          <HitPointBarCurrent>{current}</HitPointBarCurrent>
          <HitPointBarMaximum>
            / {max}
            {action}
          </HitPointBarMaximum>
          {temporary && (
            <HitPointBarTemporaryGroup>
              <HitPointBarTemporary>
                <Shield aria-hidden />
                {temporary.label}
              </HitPointBarTemporary>
              {temporary.action}
            </HitPointBarTemporaryGroup>
          )}
        </HitPointBarValues>
      </HitPointBarHeader>
      <HitPointMeter label={label} current={current} max={max} valueLabel={valueLabel} temporary={temporary?.points} />
    </HitPointBarRoot>
  );
}
