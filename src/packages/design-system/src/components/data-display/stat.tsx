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
  const hasAction = Boolean(action);

  return (
    <StatRoot className={className} $hasAction={hasAction}>
      <StatLabel>
        {icon}
        {label}
      </StatLabel>
      <StatValue $hasAction={hasAction}>{value}</StatValue>
      {hint && <StatHint>{hint}</StatHint>}
      {hasAction && <StatAction>{action}</StatAction>}
    </StatRoot>
  );
}
