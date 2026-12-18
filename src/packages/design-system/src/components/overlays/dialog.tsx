import { X } from 'lucide-react';
import { Dialog as RadixDialog } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import {
  DialogBody as StyledDialogBody,
  DialogCloseSlot,
  DialogDescription as StyledDialogDescription,
  DialogFooter as StyledDialogFooter,
  DialogHeader as StyledDialogHeader,
  DialogOverlay,
  DialogPanel,
  DialogTitle as StyledDialogTitle,
} from './dialog.styled';
import { DialogSize } from './dialog-size';

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

export type DialogContentProps = ComponentProps<typeof RadixDialog.Content> & {
  size?: DialogSize;
  closeLabel?: string;
  children: ReactNode;
};

export function DialogContent({ size = DialogSize.Medium, closeLabel, children, ...props }: DialogContentProps) {
  const container = usePortalContainer();
  return (
    <RadixDialog.Portal container={container}>
      <DialogOverlay>
        <DialogPanel $size={size} {...props}>
          {children}
          {closeLabel && (
            <DialogCloseSlot>
              <RadixDialog.Close asChild>
                <IconButton label={closeLabel} icon={<X aria-hidden />} size={ControlSize.Small} tooltip={false} />
              </RadixDialog.Close>
            </DialogCloseSlot>
          )}
        </DialogPanel>
      </DialogOverlay>
    </RadixDialog.Portal>
  );
}

export function DialogHeader(props: ComponentProps<'div'>) {
  return <StyledDialogHeader {...props} />;
}

export function DialogTitle(props: ComponentProps<typeof RadixDialog.Title>) {
  return <StyledDialogTitle {...props} />;
}

export function DialogDescription(props: ComponentProps<typeof RadixDialog.Description>) {
  return <StyledDialogDescription {...props} />;
}

export function DialogBody(props: ComponentProps<'div'>) {
  return <StyledDialogBody {...props} />;
}

export function DialogFooter(props: ComponentProps<'div'>) {
  return <StyledDialogFooter {...props} />;
}
