import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@lorewyrm/design-system';

import { CraftingDialogContent } from '../crafting/crafting.styled';

type HoldingDialogProps = {
  title: string;
  description: string;
  children: ReactNode;
  action: {
    label: string;
    icon: ReactNode;
    isLoading: boolean;
    describedBy: string | undefined;
    // Null while it is not possible.
    run: (() => void) | null;
  };
  onClose: () => void;
  onReturnFocus: () => void;
};

export function HoldingDialog({ title, description, children, action, onClose, onReturnFocus }: HoldingDialogProps) {
  const { t } = useLingui();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <CraftingDialogContent
        closeLabel={t`Close`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        <DialogFooter>
          <Button variant={ButtonVariant.Ghost} onClick={onClose}>
            {t`Cancel`}
          </Button>
          <Button
            variant={ButtonVariant.Primary}
            iconStart={action.icon}
            disabled={!action.run}
            isLoading={action.isLoading}
            aria-describedby={action.describedBy}
            onClick={() => action.run?.()}
          >
            {action.label}
          </Button>
        </DialogFooter>
      </CraftingDialogContent>
    </Dialog>
  );
}
