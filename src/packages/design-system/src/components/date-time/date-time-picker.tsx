import { type LocalDate, LocalDateTime, LocalTime } from '@js-joda/core';
import { CalendarDays, Clock, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import { ControlSize } from '../core/control-size';
import { useFieldControl, useFieldLabelId } from '../forms/field-context';
import { Calendar } from './calendar';
import { formatLocalDateTime } from './date-format';
import { formatIsoLocalDateTime, isWithinRange, today as currentDate, type WeekStartsOn } from './date-utils';
import {
  PickerClear,
  PickerContent,
  PickerFooter,
  PickerSection,
  PickerSpacer,
  PickerTrigger,
  PickerValue,
  PickerWrapper,
} from './picker.styled';
import { TimePresets } from './time-presets';
import { TimeTextField } from './time-text-field';

export type DateTimePickerProps = {
  value?: LocalDateTime | null;
  onChange: (value: LocalDateTime | null) => void;
  placeholder: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  timeInputLabel: string;
  timeInputPlaceholder?: string;
  presets?: LocalTime[];
  presetsLabel?: string;
  todayLabel?: string;
  clearLabel?: string;
  doneLabel?: string;
  defaultTime?: LocalTime;
  locale?: string;
  weekStartsOn?: WeekStartsOn;
  min?: LocalDate | null;
  max?: LocalDate | null;
  isDateDisabled?: (value: LocalDate) => boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

const defaultSessionTime = LocalTime.of(19, 0);

export function DateTimePicker({
  value = null,
  onChange,
  placeholder,
  previousMonthLabel,
  nextMonthLabel,
  timeInputLabel,
  timeInputPlaceholder,
  presets,
  presetsLabel,
  todayLabel,
  clearLabel,
  doneLabel,
  defaultTime = defaultSessionTime,
  locale,
  weekStartsOn,
  min,
  max,
  isDateDisabled,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: DateTimePickerProps) {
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
  const today = currentDate();
  const todaySelectable = isWithinRange(today, min, max) && !isDateDisabled?.(today);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [time, setTime] = useState<LocalTime>(value?.toLocalTime() ?? defaultTime);
  const display = value ? formatLocalDateTime(value, locale) : placeholder;
  const canClear = Boolean(clearLabel) && value !== null && !isDisabled;

  const valueTimeKey = value?.toLocalTime().toString();

  useEffect(() => {
    if (valueTimeKey) {
      setTime(LocalTime.parse(valueTimeKey));
    }
  }, [valueTimeKey]);

  const pickDate = (date: LocalDate) => onChange(LocalDateTime.of(date, time));

  const pickTime = (next: LocalTime) => {
    setTime(next);

    if (value) {
      onChange(LocalDateTime.of(value.toLocalDate(), next));
    }
  };

  const clear = () => {
    onChange(null);
    setTime(defaultTime);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <PickerWrapper>
        <Popover.Trigger asChild>
          <PickerTrigger
            ref={triggerRef}
            type="button"
            id={control.id}
            disabled={isDisabled}
            data-empty={value === null}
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
              clear();
              triggerRef.current?.focus();
            }}
          >
            <X aria-hidden />
          </PickerClear>
        )}
        {name && <input type="hidden" name={name} value={value ? formatIsoLocalDateTime(value) : ''} />}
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
            value={value?.toLocalDate()}
            onChange={pickDate}
            previousMonthLabel={previousMonthLabel}
            nextMonthLabel={nextMonthLabel}
            locale={locale}
            weekStartsOn={weekStartsOn}
            min={min}
            max={max}
            isDateDisabled={isDateDisabled}
            autoFocus
          />
          <PickerSection>
            <Clock aria-hidden />
            {presets && presets.length > 0 && (
              <TimePresets presets={presets} value={time} onSelect={pickTime} locale={locale} label={presetsLabel} />
            )}
            <TimeTextField value={time} onChange={pickTime} label={timeInputLabel} placeholder={timeInputPlaceholder} />
          </PickerSection>
          {(todayLabel || clearLabel || doneLabel) && (
            <PickerFooter>
              {todayLabel && (
                <Button
                  variant={ButtonVariant.Ghost}
                  size={ControlSize.ExtraSmall}
                  disabled={!todaySelectable}
                  onClick={() => pickDate(currentDate())}
                >
                  {todayLabel}
                </Button>
              )}
              {clearLabel && value && (
                <Button
                  variant={ButtonVariant.Ghost}
                  size={ControlSize.ExtraSmall}
                  onClick={() => {
                    clear();
                    setOpen(false);
                  }}
                >
                  {clearLabel}
                </Button>
              )}
              <PickerSpacer />
              {doneLabel && (
                <Button variant={ButtonVariant.Primary} size={ControlSize.ExtraSmall} onClick={() => setOpen(false)}>
                  {doneLabel}
                </Button>
              )}
            </PickerFooter>
          )}
        </PickerContent>
      </Popover.Portal>
    </Popover.Root>
  );
}
