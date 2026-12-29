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
  replacesEntries: boolean;
  isChosen: boolean;
  onConfirm: () => void;
};

export function RevertMigrationRunDialog({
  title,
  migrated,
  isProcessing,
  replacesEntries,
  isChosen,
  onConfirm,
}: RevertMigrationRunDialogProps) {
  const { t } = useLingui();
  const question = replacesEntries
    ? t`Take back the replaced ids of ${title}?`
    : t`Take back the conversion to ${title}?`;
  const effect = replacesEntries
    ? plural(migrated, {
        one: '# document gets its old ids back.',
        other: '# documents get their old ids back.',
      })
    : plural(migrated, {
        one: '# character or stat block goes back to the state before the run.',
        other: '# characters and stat blocks go back to the state before the run.',
      });
  const consequence = isChosen
    ? t`References changed since stay as they are and are listed in the run. The old entry has no replacement then, until you choose one again. This cannot be undone.`
    : replacesEntries
      ? t`References changed since stay as they are and are listed in the run. The old ids still lead to the new entries, and this run does not start again. This cannot be undone.`
      : t`What was changed since stays as it is and is listed in the run. They are converted again only when another version is installed. This cannot be undone.`;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={ButtonVariant.Destructive} iconStart={<Undo2 aria-hidden />} isLoading={isProcessing}>
          {t`Take back`}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{question}</AlertDialogTitle>
          <AlertDialogDescription>
            {effect} {consequence}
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
