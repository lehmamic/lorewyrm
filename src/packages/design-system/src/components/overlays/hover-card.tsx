import { HoverCard as RadixHoverCard } from 'radix-ui';
import type { ComponentProps } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { HoverCardPanel } from './popover.styled';

export function HoverCard({ openDelay = 350, closeDelay = 150, ...props }: ComponentProps<typeof RadixHoverCard.Root>) {
  return <RadixHoverCard.Root openDelay={openDelay} closeDelay={closeDelay} {...props} />;
}

export const HoverCardTrigger = RadixHoverCard.Trigger;

export function HoverCardContent({
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: ComponentProps<typeof RadixHoverCard.Content>) {
  const container = usePortalContainer();
  return (
    <RadixHoverCard.Portal container={container}>
      <HoverCardPanel
        side={side}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
      />
    </RadixHoverCard.Portal>
  );
}
