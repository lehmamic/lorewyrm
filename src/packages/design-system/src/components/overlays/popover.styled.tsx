import { styled } from 'next-yak';
import { HoverCard, Popover } from 'radix-ui';

import { popoverSurface } from '../../styles/surface';

export const PopoverPanel = styled(Popover.Content)`
  ${popoverSurface};
  min-width: var(--popover-min-width);
  max-width: calc(100vw - var(--space-4));
  max-height: var(--radix-popover-content-available-height);
  padding: var(--space-3);
  overflow-y: auto;
  outline: none;
`;

export const HoverCardPanel = styled(HoverCard.Content)`
  ${popoverSurface};
  width: max-content;
  max-width: min(var(--dialog-width-sm), calc(100vw - var(--space-4)));
  max-height: var(--radix-hover-card-content-available-height);
  padding: var(--space-3) var(--space-3-5);
  overflow-y: auto;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
`;
