import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogSize,
  DialogTitle,
} from '@lorewyrm/design-system';

export type ChoiceDialogProps = {
  title: string;
  description: string;
  onClose: () => void;
  size?: DialogSize;
  children: ReactNode;
  onReturnFocus?: () => void;
};

export function ChoiceDialogFrame({ title, description, size, onClose, onReturnFocus, children }: ChoiceDialogProps) {
  const { t } = useLingui();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={t`Close`}
        size={size}
        onCloseAutoFocus={
          onReturnFocus &&
          ((event) => {
            event.preventDefault();
            onReturnFocus();
          })
        }
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
