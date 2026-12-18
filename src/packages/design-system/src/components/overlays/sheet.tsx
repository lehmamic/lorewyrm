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
  children: ReactNode;
};

export function SheetContent({ side = SheetSide.Right, children, ...props }: SheetContentProps) {
  const container = usePortalContainer();
  return (
    <RadixDialog.Portal container={container}>
      <SheetOverlay />
      <SheetPanel $side={side} {...props}>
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
