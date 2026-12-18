import { X } from 'lucide-react';

import {
  ConditionMonitorBox,
  ConditionMonitorBoxes,
  ConditionMonitorHeader,
  ConditionMonitorLabel,
  ConditionMonitorRoot,
  ConditionMonitorValue,
} from './condition-monitor.styled';

const maxBoxes = 60;

export type ConditionMonitorProps = {
  label: string;
  value: number;
  max: number;
  valueLabel: string;
  className?: string;
};

export function ConditionMonitor({ label, value, max, valueLabel, className }: ConditionMonitorProps) {
  const boxes = max > 0 && max <= maxBoxes ? max : 0;

  return (
    <ConditionMonitorRoot className={className} role="img" aria-label={`${label}: ${valueLabel}`}>
      <ConditionMonitorHeader>
        <ConditionMonitorLabel>{label}</ConditionMonitorLabel>
        <ConditionMonitorValue>{valueLabel}</ConditionMonitorValue>
      </ConditionMonitorHeader>
      {boxes > 0 && (
        <ConditionMonitorBoxes>
          {Array.from({ length: boxes }, (_, index) => (
            <ConditionMonitorBox key={index} $isFilled={index < value} data-filled={index < value || undefined}>
              {index < value && <X aria-hidden />}
            </ConditionMonitorBox>
          ))}
        </ConditionMonitorBoxes>
      )}
    </ConditionMonitorRoot>
  );
}
