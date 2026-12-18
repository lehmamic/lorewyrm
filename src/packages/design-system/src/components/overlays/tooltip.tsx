import { Tooltip as RadixTooltip } from 'radix-ui';
import { createContext, type ReactNode, useContext } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { TooltipContent, TooltipShortcut } from './tooltip.styled';

type TooltipProps = {
  content: ReactNode;
  shortcut?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  delayDuration?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

const TooltipProviderPresent = createContext(false);

export function TooltipProvider({ children, delayDuration = 300 }: { children: ReactNode; delayDuration?: number }) {
  return (
    <TooltipProviderPresent.Provider value>
      <RadixTooltip.Provider delayDuration={delayDuration}>{children}</RadixTooltip.Provider>
    </TooltipProviderPresent.Provider>
  );
}

export function Tooltip({
  content,
  shortcut,
  side = 'top',
  align = 'center',
  delayDuration,
  open,
  defaultOpen,
  onOpenChange,
  children,
}: TooltipProps) {
  const container = usePortalContainer();
  const hasProvider = useContext(TooltipProviderPresent);

  const tooltip = (
    <RadixTooltip.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} delayDuration={delayDuration}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal container={container}>
        <TooltipContent side={side} align={align} sideOffset={6} collisionPadding={8}>
          {content}
          {shortcut && <TooltipShortcut translate="no">{shortcut}</TooltipShortcut>}
        </TooltipContent>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );

  return hasProvider ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>;
}
