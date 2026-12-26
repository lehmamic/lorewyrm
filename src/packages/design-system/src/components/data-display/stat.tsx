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
  const length = typeof value === 'string' || typeof value === 'number' ? String(value).length : 0;

  return (
    <StatRoot className={className} $hasAction={hasAction}>
      <StatLabel $hasAction={hasAction}>
        {icon}
        {label}
      </StatLabel>
      <StatValue $hasAction={hasAction} $length={length}>
        {value}
      </StatValue>
      {hint && <StatHint>{hint}</StatHint>}
      {hasAction && <StatAction data-stat-action>{action}</StatAction>}
    </StatRoot>
  );
}
