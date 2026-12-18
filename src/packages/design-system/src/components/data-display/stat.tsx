import type { ReactNode } from 'react';

import { StatAction, StatHint, StatLabel, StatRoot, StatValue } from './stat.styled';

export type StatProps = {
  label: ReactNode;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function Stat({ label, value, icon, hint, action, className }: StatProps) {
  return (
    <StatRoot className={className}>
      <StatLabel>
        {icon}
        {label}
        {action && <StatAction>{action}</StatAction>}
      </StatLabel>
      <StatValue>{value}</StatValue>
      {hint && <StatHint>{hint}</StatHint>}
    </StatRoot>
  );
}
