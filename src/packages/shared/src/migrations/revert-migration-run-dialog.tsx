import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Undo2 } from 'lucide-react';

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
} from '@lorewyrm/design-system';

type RevertMigrationRunDialogProps = {
  title: string;
  migrated: number;
  isProcessing: boolean;
  onConfirm: () => void;
};

export function RevertMigrationRunDialog({ title, migrated, isProcessing, onConfirm }: RevertMigrationRunDialogProps) {
  const { t } = useLingui();
  const effect = plural(migrated, {
    one: '# character or stat block goes back to the state before the run.',
    other: '# characters and stat blocks go back to the state before the run.',
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={ButtonVariant.Destructive} iconStart={<Undo2 aria-hidden />} isLoading={isProcessing}>
          {t`Take back`}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t`Take back the conversion to ${title}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {effect}{' '}
            {t`What was changed since stays as it is and is listed in the run. They are converted again only when another version is installed. This cannot be undone.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t`Cancel`}</AlertDialogCancel>
          <AlertDialogAction variant={ButtonVariant.Destructive} onClick={onConfirm}>
            {t`Take back the run`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
