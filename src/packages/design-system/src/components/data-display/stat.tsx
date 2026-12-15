import type { ReactNode } from 'react';

import { StatHint, StatLabel, StatRoot, StatValue } from './stat.styled';

export type StatProps = {
  label: ReactNode;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  className?: string;
};

export function Stat({ label, value, icon, hint, className }: StatProps) {
  return (
    <StatRoot className={className}>
      <StatLabel>
        {icon}
        {label}
      </StatLabel>
      <StatValue>{value}</StatValue>
      {hint && <StatHint>{hint}</StatHint>}
    </StatRoot>
  );
}
