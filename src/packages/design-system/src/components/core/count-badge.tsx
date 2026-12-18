import type { ReactNode } from 'react';

import { CountBadgeRoot, CountBadgeValue } from './count-badge.styled';

export type CountBadgeProps = {
  count: number;
  max?: number;
  children: ReactNode;
  className?: string;
};

export function CountBadge({ count, max = 9, children, className }: CountBadgeProps) {
  return (
    <CountBadgeRoot className={className}>
      {children}
      {count > 0 && (
        <CountBadgeValue aria-hidden translate="no">
          {count > max ? `${max}+` : count}
        </CountBadgeValue>
      )}
    </CountBadgeRoot>
  );
}
