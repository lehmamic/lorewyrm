import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Archive } from 'lucide-react';
import { useEffect, useState } from 'react';
import { graphql } from 'react-relay';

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
  Spinner,
  Text,
} from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { useFreshQuery } from '../relay/use-fresh-query';
import type { retireContentPackDialogQuery } from './__generated__/retireContentPackDialogQuery.graphql';

type PreviewProps = { id: string; fetchKey: string; onReady: (isReady: boolean) => void };

function RetirementPreview({ id, fetchKey, onReady }: PreviewProps) {
  const { t } = useLingui();
  const { contentPackRetirement } = useFreshQuery<retireContentPackDialogQuery>(
    graphql`
      query retireContentPackDialogQuery($id: ID!) {
        contentPackRetirement(id: $id) {
          entryCount
          chapterCount
        }
      }
    `,
    { id },
    { fetchKey },
  );
  const isKnown = contentPackRetirement != null;

  useEffect(() => {
    if (isKnown) {
      onReady(true);
    }
  }, [isKnown, onReady]);

  if (!contentPackRetirement) {
    return <Text role="alert">{t`This content pack cannot be retired.`}</Text>;
  }

  const { entryCount, chapterCount } = contentPackRetirement;

  return (
    <div role="status">
      <Text>
        {plural(entryCount, {
          0: 'No entry disappears from the compendium.',
          one: '# entry disappears from the compendium, because no other pack has it.',
          other: '# entries disappear from the compendium, because no other pack has them.',
        })}
      </Text>
      <Text>
        {plural(chapterCount, {
          0: 'No book chapter loses sections.',
          one: '# book chapter loses sections that no other pack has.',
          other: '# book chapters lose sections that no other pack has.',
        })}
      </Text>
    </div>
  );
}

type ConfirmationProps = { id: string; packId: string; fetchKey: string; onConfirm: () => void };

function Confirmation({ id, packId, fetchKey, onConfirm }: ConfirmationProps) {
  const { t } = useLingui();
  const [isReady, setIsReady] = useState(false);

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{t`Retire ${packId}?`}</AlertDialogTitle>
        <AlertDialogDescription>
          {t`Its entries and book chapters are marked as removed. Nothing is deleted: licenses and unlocks stay, and you can restore the pack on this page.`}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <QueryBoundary
        fallback={<Spinner label={t`Counting what disappears`} />}
        errorFallback={(retry) => (
          <div role="alert">
            <Text>{t`What disappears could not be counted.`}</Text>
            <Button size={ControlSize.Small} onClick={retry}>{t`Try again`}</Button>
          </div>
        )}
      >
        <RetirementPreview id={id} fetchKey={fetchKey} onReady={setIsReady} />
      </QueryBoundary>
      <AlertDialogFooter>
        <AlertDialogCancel>{t`Cancel`}</AlertDialogCancel>
        <AlertDialogAction variant={ButtonVariant.Destructive} disabled={!isReady} onClick={onConfirm}>
          {t`Retire pack`}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

type RetireContentPackDialogProps = { id: string; packId: string; isProcessing: boolean; onConfirm: () => void };

export function RetireContentPackDialog({ id, packId, isProcessing, onConfirm }: RetireContentPackDialogProps) {
  const { t } = useLingui();
  const [openings, setOpenings] = useState(0);

  return (
    <AlertDialog onOpenChange={(isOpen) => isOpen && setOpenings((count) => count + 1)}>
      <AlertDialogTrigger asChild>
        <Button
          size={ControlSize.Small}
          iconStart={<Archive aria-hidden />}
          isLoading={isProcessing}
          aria-label={t`Retire ${packId}`}
        >
          {t`Retire`}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <Confirmation id={id} packId={packId} fetchKey={String(openings)} onConfirm={onConfirm} />
      </AlertDialogContent>
    </AlertDialog>
  );
}
