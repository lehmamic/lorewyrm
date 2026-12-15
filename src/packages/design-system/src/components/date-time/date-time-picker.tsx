import { CalendarDays, Clock, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';

import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import { ControlSize } from '../core/control-size';
import { useFieldControl, useFieldLabelId } from '../forms/field-context';
import { Calendar } from './calendar';
import {
  formatIsoDateTime,
  type IsoDate,
  type IsoDateTime,
  type IsoTime,
  isValidIsoTime,
  isWithinRange,
  joinIsoDateTime,
  parseIsoDateTime,
  todayIsoDate,
  type WeekStartsOn,
} from './date-utils';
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
  value?: IsoDateTime | '';
  onChange: (value: IsoDateTime | '') => void;
  placeholder: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  timeInputLabel: string;
  timeInputPlaceholder?: string;
  presets?: IsoTime[];
  presetsLabel?: string;
  todayLabel?: string;
  clearLabel?: string;
  doneLabel?: string;
  defaultTime?: IsoTime;
  locale?: string;
  weekStartsOn?: WeekStartsOn;
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (value: IsoDate) => boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

export function DateTimePicker({
  value = '',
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
  defaultTime = '19:00',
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
  const control = useFieldControl({
    id,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid ? true : undefined,
    disabled,
  });
  const fieldLabelId = useFieldLabelId();
  const isDisabled = Boolean(control.disabled);
  const valueId = fieldLabelId && !ariaLabel && control.id ? `${control.id}-value` : undefined;
  const today = todayIsoDate();
  const todaySelectable = isWithinRange(today, min, max) && !isDateDisabled?.(today);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const parts = parseIsoDateTime(value);
  const [time, setTime] = useState<IsoTime>(parts?.time ?? defaultTime);
  const display = parts ? formatIsoDateTime(value, locale) : placeholder;
  const canClear = Boolean(clearLabel) && parts !== null && !isDisabled;

  const valueTime = parts?.time;

  useEffect(() => {
    if (valueTime) {
      setTime(valueTime);
    }
  }, [valueTime]);

  const effectiveTime = isValidIsoTime(time) ? time : defaultTime;

  const pickDate = (date: IsoDate) => onChange(joinIsoDateTime(date, effectiveTime));

  const pickTime = (next: IsoTime) => {
    setTime(next);

    if (parts) {
      onChange(joinIsoDateTime(parts.date, next));
    }
  };

  const clear = () => {
    onChange('');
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
            data-empty={!parts}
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
        {name && <input type="hidden" name={name} value={value} />}
      </PickerWrapper>
      <Popover.Portal>
        <PickerContent
          align="start"
          sideOffset={6}
          collisionPadding={8}
          aria-label={ariaLabel ?? placeholder}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <Calendar
            value={parts?.date}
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
              <TimePresets
                presets={presets}
                value={effectiveTime}
                onSelect={pickTime}
                locale={locale}
                label={presetsLabel}
              />
            )}
            <TimeTextField
              value={effectiveTime}
              onChange={pickTime}
              label={timeInputLabel}
              placeholder={timeInputPlaceholder}
            />
          </PickerSection>
          {(todayLabel || clearLabel || doneLabel) && (
            <PickerFooter>
              {todayLabel && (
                <Button
                  variant={ButtonVariant.Ghost}
                  size={ControlSize.ExtraSmall}
                  disabled={!todaySelectable}
                  onClick={() => pickDate(todayIsoDate())}
                >
                  {todayLabel}
                </Button>
              )}
              {clearLabel && parts && (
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
