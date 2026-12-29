import { X } from 'lucide-react';
import { Dialog as RadixDialog } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import {
  SheetActions,
  SheetBody as StyledSheetBody,
  SheetDescription as StyledSheetDescription,
  SheetFooter as StyledSheetFooter,
  SheetHeader as StyledSheetHeader,
  SheetHeading,
  SheetOverlay,
  SheetPanel,
  SheetTitle as StyledSheetTitle,
} from './sheet.styled';
import { SheetSide } from './sheet-side';

export const Sheet = RadixDialog.Root;
export const SheetTrigger = RadixDialog.Trigger;
export const SheetClose = RadixDialog.Close;

export type SheetContentProps = ComponentProps<typeof RadixDialog.Content> & {
  side?: SheetSide;
  keepsFocus?: boolean;
  children: ReactNode;
};

const focusKeepers: Partial<SheetContentProps> = {
  onOpenAutoFocus: (event) => event.preventDefault(),
  onInteractOutside: (event) => event.preventDefault(),
  onEscapeKeyDown: (event) => {
    const { target } = event;
    if (target instanceof Element && target !== document.body && !target.closest('[data-slot="sheet"]')) {
      event.preventDefault();
    }
  },
};

export function SheetContent({ side = SheetSide.Right, keepsFocus = false, children, ...props }: SheetContentProps) {
  const keepers = keepsFocus ? focusKeepers : {};
  const onEscapeKeyDown = (event: KeyboardEvent) => {
    keepers.onEscapeKeyDown?.(event);
    props.onEscapeKeyDown?.(event);
  };
  const container = usePortalContainer();
  return (
    <RadixDialog.Portal container={container}>
      <SheetOverlay />
      <SheetPanel data-slot="sheet" $side={side} {...keepers} {...props} onEscapeKeyDown={onEscapeKeyDown}>
        {children}
      </SheetPanel>
    </RadixDialog.Portal>
  );
}

type SheetHeaderProps = ComponentProps<'div'> & {
  closeLabel?: string;
  actions?: ReactNode;
};

export function SheetHeader({ closeLabel, actions, children, ...props }: SheetHeaderProps) {
  return (
    <StyledSheetHeader {...props}>
      <SheetHeading>{children}</SheetHeading>
      {(actions || closeLabel) && (
        <SheetActions>
          {actions}
          {closeLabel && (
            <RadixDialog.Close asChild>
              <IconButton label={closeLabel} icon={<X aria-hidden />} size={ControlSize.Small} tooltip={false} />
            </RadixDialog.Close>
          )}
        </SheetActions>
      )}
    </StyledSheetHeader>
  );
}

export function SheetTitle(props: ComponentProps<typeof RadixDialog.Title>) {
  return <StyledSheetTitle {...props} />;
}

export function SheetDescription(props: ComponentProps<typeof RadixDialog.Description>) {
  return <StyledSheetDescription {...props} />;
}

export function SheetBody(props: ComponentProps<'div'>) {
  return <StyledSheetBody {...props} />;
}

export function SheetFooter(props: ComponentProps<'div'>) {
  return <StyledSheetFooter {...props} />;
}
