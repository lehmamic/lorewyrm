import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  IconButton,
  NumberInput,
} from '@lorewyrm/design-system';

import {
  addPollRow,
  defaultPollDates,
  isDuplicate,
  isPollValid,
  maxPollDates,
  minPollDates,
  resizePoll,
} from './poll-draft';
import { PollForm, PollRowError, PollRowItem, PollRows } from './poll-setup.styled';
import { SessionDatePicker } from './session-date-picker';

type PollSetupProps = {
  freeDates: readonly LocalDateTime[];
  isProcessing: boolean;
  onStart: (dates: LocalDateTime[]) => void;
  onClose: () => void;
};

export function PollSetup({ freeDates, isProcessing, onStart, onClose }: PollSetupProps) {
  const { t } = useLingui();
  const errorId = useId();
  const [rows, setRows] = useState(() => resizePoll([], defaultPollDates, freeDates));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t`Close`}>
        <DialogHeader>
          <DialogTitle>{t`Date poll`}</DialogTitle>
          <DialogDescription>
            {t`The players vote on these dates and can propose their own. You fix the date.`}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <PollForm>
            <Field label={t`Number of dates`}>
              <NumberInput
                value={rows.length}
                min={minPollDates}
                max={maxPollDates}
                decrementLabel={t`Fewer dates`}
                incrementLabel={t`More dates`}
                onValueChange={(count) => count !== null && setRows((current) => resizePoll(current, count, freeDates))}
              />
            </Field>
            <PollRows aria-label={t`Proposed dates`}>
              {rows.map((row, index) => {
                const hasError = isDuplicate(rows, index);
                const rowErrorId = `${errorId}-${row.id}`;

                return (
                  <li key={row.id}>
                    <PollRowItem>
                      <SessionDatePicker
                        label={t`Date ${index + 1}`}
                        value={row.date}
                        invalid={hasError}
                        describedBy={hasError ? rowErrorId : undefined}
                        onChange={(date) =>
                          setRows((current) =>
                            current.map((candidate) => (candidate.id === row.id ? { ...candidate, date } : candidate)),
                          )
                        }
                      />
                      {rows.length > minPollDates && (
                        <IconButton
                          label={t`Remove date ${index + 1}`}
                          icon={<Trash2 aria-hidden />}
                          onClick={() => setRows((current) => current.filter(({ id }) => id !== row.id))}
                        />
                      )}
                    </PollRowItem>
                    {hasError && <PollRowError id={rowErrorId}>{t`This date is already in the list.`}</PollRowError>}
                  </li>
                );
              })}
            </PollRows>
            {rows.length < maxPollDates && (
              <div>
                <Button
                  size={ControlSize.Small}
                  variant={ButtonVariant.Ghost}
                  iconStart={<Plus aria-hidden />}
                  onClick={() => setRows((current) => addPollRow(current, freeDates))}
                >
                  {t`Add a date`}
                </Button>
              </div>
            )}
          </PollForm>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>{t`Cancel`}</Button>
          <Button
            variant={ButtonVariant.Primary}
            isLoading={isProcessing}
            disabled={!isPollValid(rows)}
            onClick={() => onStart(rows.flatMap(({ date }) => date ?? []))}
          >
            {t`Start the poll`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
