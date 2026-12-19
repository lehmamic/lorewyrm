import { styled } from 'next-yak';
import { Tooltip } from 'radix-ui';

import { fadeIn } from '../../styles/motion';

export const TooltipContent = styled(Tooltip.Content)`
  z-index: var(--z-tooltip);
  max-width: var(--tooltip-max-width);
  padding: var(--space-1-5) var(--space-2-5);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface-3);
  box-shadow: var(--shadow-sm);
  color: var(--text);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-snug);
  text-wrap: pretty;
  user-select: none;

  &[data-state='delayed-open'],
  &[data-state='instant-open'] {
    animation: ${fadeIn} var(--duration-fast) var(--ease-out);
  }
`;

export const TooltipShortcut = styled.span`
  margin-left: var(--space-2);
  color: var(--text-2);
`;
