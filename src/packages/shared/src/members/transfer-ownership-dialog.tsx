import { useLingui } from '@lingui/react/macro';
import { Crown } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  ButtonVariant,
  ControlSize,
} from '@dm-tool/design-system';

type TransferOwnershipDialogProps = {
  name: string;
  isProcessing: boolean;
  onConfirm: () => void;
};

export function TransferOwnershipDialog({ name, isProcessing, onConfirm }: TransferOwnershipDialogProps) {
  const { t } = useLingui();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size={ControlSize.Small}
          variant={ButtonVariant.Ghost}
          iconStart={<Crown aria-hidden />}
          aria-label={t`Make ${name} the owner`}
          isLoading={isProcessing}
        >
          {t`Make owner`}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t`Transfer the world to ${name}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {t`${name} then manages the members and can delete the world. You stay a contributor and cannot undo this yourself.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t`Cancel`}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t`Transfer ownership`}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
