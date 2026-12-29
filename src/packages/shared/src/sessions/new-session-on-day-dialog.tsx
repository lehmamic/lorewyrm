import { type LocalDate, type LocalDateTime, LocalTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
} from '@lorewyrm/design-system';

import { type RhythmDraft, weekdays } from '../campaigns/rhythm-draft';
import { useErrorToast } from '../feedback/use-error-toast';
import { currentMinute } from './current-minute';
import { SessionDatePicker } from './session-date-picker';

function usualTimeOn(rhythm: RhythmDraft, day: LocalDate): LocalTime {
  const weekday = weekdays[day.dayOfWeek().value() - 1];
  const slot = rhythm.slots.find((candidate) => candidate.day === weekday) ?? rhythm.slots[0];

  return slot?.time ?? LocalTime.of(19, 0);
}

type NewSessionOnDayDialogProps = {
  day: LocalDate;
  rhythm: RhythmDraft;
  isProcessing: boolean;
  onCreate: (date: LocalDateTime) => Promise<void>;
  onClose: () => void;
  onReturnFocus: () => void;
};

export function NewSessionOnDayDialog({
  day,
  rhythm,
  isProcessing,
  onCreate,
  onClose,
  onReturnFocus,
}: NewSessionOnDayDialogProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const [date, setDate] = useState<LocalDateTime | null>(() => day.atTime(usualTimeOn(rhythm, day)));
  const isPast = date !== null && !date.isAfter(currentMinute());

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={t`Close`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t`New session`}</DialogTitle>
          <DialogDescription>{t`All players are told about the date at once.`}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Field label={t`Date of the session`} error={isPast ? t`Choose a time that is still to come.` : undefined}>
            <SessionDatePicker label={t`Date of the session`} value={date} onChange={setDate} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>{t`Cancel`}</Button>
          <Button
            variant={ButtonVariant.Primary}
            isLoading={isProcessing}
            disabled={!date || isPast}
            onClick={() => date && onCreate(date).then(onClose, showError)}
          >
            {t`Plan session`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
