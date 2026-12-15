import type { ReactNode } from 'react';

import {
  EmptyStateAction,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateRoot,
  EmptyStateTitle,
} from './empty-state.styled';

export type EmptyStateProps = {
  title: ReactNode;
  icon?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, icon, description, action, className }: EmptyStateProps) {
  return (
    <EmptyStateRoot className={className}>
      {icon && <EmptyStateIcon aria-hidden>{icon}</EmptyStateIcon>}
      <EmptyStateTitle>{title}</EmptyStateTitle>
      {description && <EmptyStateDescription>{description}</EmptyStateDescription>}
      {action && <EmptyStateAction>{action}</EmptyStateAction>}
    </EmptyStateRoot>
  );
}
