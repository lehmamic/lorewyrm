import { Shield } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  HitPointBarCurrent,
  HitPointBarHeader,
  HitPointBarLabel,
  HitPointBarMaximum,
  HitPointBarRoot,
  HitPointBarShield,
  HitPointBarTemporary,
  HitPointBarValues,
} from './hit-point-bar.styled';
import { HitPointMeter } from './hit-point-meter';

export type HitPointBarProps = {
  label: string;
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
        {!isLabelHidden && <HitPointBarLabel>{label}</HitPointBarLabel>}
        <HitPointBarValues>
          <HitPointBarCurrent>{current}</HitPointBarCurrent>
          <HitPointBarMaximum>
            / {max}
            {action}
          </HitPointBarMaximum>
          {temporary && (
            <HitPointBarShield>
              <HitPointBarTemporary>
                <Shield aria-hidden />
                {temporary.label}
              </HitPointBarTemporary>
              {temporary.action}
            </HitPointBarShield>
          )}
        </HitPointBarValues>
      </HitPointBarHeader>
      <HitPointMeter label={label} current={current} max={max} valueLabel={valueLabel} temporary={temporary?.points} />
    </HitPointBarRoot>
  );
}
