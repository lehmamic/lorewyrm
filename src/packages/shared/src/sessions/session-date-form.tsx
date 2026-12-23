import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { Button } from '@lorewyrm/design-system';

import { SessionDatePicker } from './session-date-picker';
import { DetailActions } from './session-detail.styled';

type SessionDateFormProps = {
  date: LocalDateTime | null;
  isProcessing: boolean;
  onSchedule: (date: LocalDateTime) => void;
  onClear: () => void;
};

export function SessionDateForm({ date, isProcessing, onSchedule, onClear }: SessionDateFormProps) {
  const { t } = useLingui();
  const [draft, setDraft] = useState(date);
  const isChanged = draft !== null && !(date && draft.equals(date));

  return (
    <DetailActions>
      <SessionDatePicker label={t`Date of the session`} value={draft} onChange={setDraft} />
      {isChanged && (
        <Button isLoading={isProcessing} onClick={() => onSchedule(draft)}>
          {date ? t`Move session` : t`Set date`}
        </Button>
      )}
      {date && (
        <Button disabled={isProcessing} onClick={onClear}>
          {t`Remove date`}
        </Button>
      )}
    </DetailActions>
  );
}
