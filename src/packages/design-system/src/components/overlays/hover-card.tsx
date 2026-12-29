import { HoverCard as RadixHoverCard, Slot } from 'radix-ui';
import { type ComponentProps, useRef } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { HoverCardPanel } from './popover.styled';

export function HoverCard({ openDelay = 350, closeDelay = 150, ...props }: ComponentProps<typeof RadixHoverCard.Root>) {
  return <RadixHoverCard.Root openDelay={openDelay} closeDelay={closeDelay} {...props} />;
}

type HoverCardTriggerProps = ComponentProps<typeof RadixHoverCard.Trigger>;

function MovedOverTrigger({
  asChild = false,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onFocus,
  onBlur,
  onOwnFocus,
  ...props
}: HoverCardTriggerProps & { onOwnFocus: HoverCardTriggerProps['onFocus'] }) {
  const hasMoved = useRef(false);
  const Trigger = asChild ? Slot.Root : 'a';

  return (
    <Trigger
      {...props}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        // Why: the browser also sends an enter when the trigger appears under a resting pointer.
        if (!hasMoved.current) {
          hasMoved.current = true;
          // Why: Radix forgets the timer of a former focus or hover, and that one would open the card later.
          onPointerLeave?.(event);
          onPointerEnter?.(event);
        }
      }}
      onPointerLeave={(event) => {
        hasMoved.current = false;
        onPointerLeave?.(event);
      }}
      onFocus={(event) => {
        onOwnFocus?.(event);
        if (!event.defaultPrevented) {
          onBlur?.(event);
          onFocus?.(event);
        }
      }}
      onBlur={onBlur}
    />
  );
}

export function HoverCardTrigger({ asChild, children, onFocus, ...props }: HoverCardTriggerProps) {
  return (
    <RadixHoverCard.Trigger asChild {...props}>
      <MovedOverTrigger asChild={asChild} onOwnFocus={onFocus}>
        {children}
      </MovedOverTrigger>
    </RadixHoverCard.Trigger>
  );
}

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
