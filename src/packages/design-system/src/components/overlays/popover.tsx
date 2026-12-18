import { Popover as RadixPopover } from 'radix-ui';
import type { ComponentProps } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { PopoverPanel } from './popover.styled';

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverAnchor = RadixPopover.Anchor;
export const PopoverClose = RadixPopover.Close;

export function PopoverContent({
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: ComponentProps<typeof RadixPopover.Content>) {
  const container = usePortalContainer();
  return (
    <RadixPopover.Portal container={container}>
      <PopoverPanel side={side} align={align} sideOffset={sideOffset} collisionPadding={collisionPadding} {...props} />
    </RadixPopover.Portal>
  );
}
