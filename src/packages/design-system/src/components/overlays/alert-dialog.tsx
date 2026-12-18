import { AlertDialog as RadixAlertDialog } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { Button, type ButtonProps } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import {
  AlertDialogDescription as StyledAlertDialogDescription,
  AlertDialogFooter as StyledAlertDialogFooter,
  AlertDialogHeader as StyledAlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPanel,
  AlertDialogTitle as StyledAlertDialogTitle,
} from './alert-dialog.styled';

export const AlertDialog = RadixAlertDialog.Root;
export const AlertDialogTrigger = RadixAlertDialog.Trigger;

export function AlertDialogContent({ children, ...props }: ComponentProps<typeof RadixAlertDialog.Content>) {
  const container = usePortalContainer();
  return (
    <RadixAlertDialog.Portal container={container}>
      <AlertDialogOverlay>
        <AlertDialogPanel {...props}>{children}</AlertDialogPanel>
      </AlertDialogOverlay>
    </RadixAlertDialog.Portal>
  );
}

export function AlertDialogHeader(props: ComponentProps<'div'>) {
  return <StyledAlertDialogHeader {...props} />;
}

export function AlertDialogTitle(props: ComponentProps<typeof RadixAlertDialog.Title>) {
  return <StyledAlertDialogTitle {...props} />;
}

export function AlertDialogDescription(props: ComponentProps<typeof RadixAlertDialog.Description>) {
  return <StyledAlertDialogDescription {...props} />;
}

export function AlertDialogFooter(props: ComponentProps<'div'>) {
  return <StyledAlertDialogFooter {...props} />;
}

type AlertDialogButtonProps = Omit<ButtonProps, 'asChild'> & {
  children: ReactNode;
};

export function AlertDialogAction({ variant = ButtonVariant.Primary, ...props }: AlertDialogButtonProps) {
  return (
    <RadixAlertDialog.Action asChild>
      <Button variant={variant} {...props} />
    </RadixAlertDialog.Action>
  );
}

export function AlertDialogCancel({ variant = ButtonVariant.Secondary, ...props }: AlertDialogButtonProps) {
  return (
    <RadixAlertDialog.Cancel asChild>
      <Button variant={variant} {...props} />
    </RadixAlertDialog.Cancel>
  );
}
