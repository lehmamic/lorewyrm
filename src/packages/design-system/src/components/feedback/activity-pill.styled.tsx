import { css, styled } from 'next-yak';

import { slideInUp } from '../../styles/motion';
import { ActivityPillPlacement } from './activity-pill-placement';

export const ActivityPillRoot = styled.div<{ $placement: ActivityPillPlacement }>`
  position: fixed;
  z-index: var(--z-toast);
  max-width: calc(100vw - var(--space-8));
  pointer-events: none;

  ${({ $placement }) =>
    $placement === ActivityPillPlacement.Top &&
    css`
      top: calc(var(--layout-shell-top-height) + var(--space-3) + env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%);
    `}

  ${({ $placement }) =>
    $placement === ActivityPillPlacement.Bottom &&
    css`
      bottom: calc(var(--space-6) + env(safe-area-inset-bottom));
      left: calc(var(--space-4) + env(safe-area-inset-left));
    `}
`;

export const ActivityPillBody = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-full);
  background: var(--surface-3);
  box-shadow: var(--shadow-md);
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  animation: ${slideInUp} var(--duration-base) var(--ease-out);
`;

export const ActivityPillLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ActivityPillHint = styled.span`
  flex: none;
  color: var(--text-2);
  font-weight: var(--font-weight-regular);
`;
