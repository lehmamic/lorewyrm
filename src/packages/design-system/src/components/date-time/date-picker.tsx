import type { LocalDate } from '@js-joda/core';
import { CalendarDays, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useRef, useState } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { useFieldControl, useFieldLabelId } from '../forms/field-context';
import { Calendar } from './calendar';
import { formatLocalDate } from './date-format';
import type { WeekStartsOn } from './date-utils';
import { PickerClear, PickerContent, PickerTrigger, PickerValue, PickerWrapper } from './picker.styled';

export type DatePickerProps = {
  value?: LocalDate | null;
  onChange: (value: LocalDate | null) => void;
  placeholder: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  clearLabel?: string;
  locale?: string;
  weekStartsOn?: WeekStartsOn;
  min?: LocalDate | null;
  max?: LocalDate | null;
  isDateDisabled?: (value: LocalDate) => boolean;
  format?: (value: LocalDate) => string;
  disabled?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

export function DatePicker({
  value = null,
  onChange,
  placeholder,
  previousMonthLabel,
  nextMonthLabel,
  clearLabel,
  locale,
  weekStartsOn,
  min,
  max,
  isDateDisabled,
  format,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: DatePickerProps) {
  const container = usePortalContainer();
  const control = useFieldControl({
    id,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid ? true : undefined,
    disabled,
  });
  const fieldLabelId = useFieldLabelId();
  const isDisabled = Boolean(control.disabled);
  const valueId = fieldLabelId && !ariaLabel && control.id ? `${control.id}-value` : undefined;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hasValue = value !== null;
  const display = value ? (format ? format(value) : formatLocalDate(value, locale)) : placeholder;
  const canClear = Boolean(clearLabel) && hasValue && !isDisabled;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <PickerWrapper>
        <Popover.Trigger asChild>
          <PickerTrigger
            ref={triggerRef}
            type="button"
            id={control.id}
            disabled={isDisabled}
            data-empty={!hasValue}
            $hasClear={canClear}
            aria-label={ariaLabel ? `${ariaLabel}: ${display}` : undefined}
            aria-labelledby={valueId ? `${fieldLabelId} ${valueId}` : undefined}
            aria-describedby={control['aria-describedby']}
            aria-invalid={control['aria-invalid']}
            aria-required={control['aria-required']}
          >
            <CalendarDays aria-hidden />
            <PickerValue id={valueId}>{display}</PickerValue>
          </PickerTrigger>
        </Popover.Trigger>
        {canClear && (
          <PickerClear
            type="button"
            aria-label={clearLabel}
            onClick={() => {
              onChange(null);
              triggerRef.current?.focus();
            }}
          >
            <X aria-hidden />
          </PickerClear>
        )}
        {name && <input type="hidden" name={name} value={value?.toString() ?? ''} />}
      </PickerWrapper>
      <Popover.Portal container={container}>
        <PickerContent
          align="start"
          sideOffset={6}
          collisionPadding={8}
          aria-label={ariaLabel ?? placeholder}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <Calendar
            value={value}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
            previousMonthLabel={previousMonthLabel}
            nextMonthLabel={nextMonthLabel}
            locale={locale}
            weekStartsOn={weekStartsOn}
            min={min}
            max={max}
            isDateDisabled={isDateDisabled}
            autoFocus
          />
        </PickerContent>
      </Popover.Portal>
    </Popover.Root>
  );
}
