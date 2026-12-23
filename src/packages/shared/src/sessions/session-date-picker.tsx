import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';

import { DateTimePicker } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';

type SessionDatePickerProps = {
  label: string;
  value: LocalDateTime | null;
  onChange: (value: LocalDateTime | null) => void;
  invalid?: boolean;
  describedBy?: string;
};

export function SessionDatePicker({ label, value, onChange, invalid, describedBy }: SessionDatePickerProps) {
  const { t } = useLingui();
  const { locale } = useLocale();

  return (
    <DateTimePicker
      aria-label={label}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      value={value}
      onChange={onChange}
      placeholder={t`Pick a date`}
      previousMonthLabel={t`Previous month`}
      nextMonthLabel={t`Next month`}
      timeInputLabel={t`Time`}
      doneLabel={t`Done`}
      locale={locale}
    />
  );
}
