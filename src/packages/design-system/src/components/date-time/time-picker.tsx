import { LocalTime } from '@js-joda/core';
import { Clock, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useMemo, useRef, useState } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import { useFieldControl, useFieldLabelId } from '../forms/field-context';
import { formatHour, formatLocalTime } from './date-format';
import { formatIsoLocalTime, pad } from './date-utils';
import { PickerClear, PickerContent, PickerSection, PickerTrigger, PickerValue, PickerWrapper } from './picker.styled';
import { TimeColumn } from './time-column';
import { TimeColumns } from './time-column.styled';
import { TimePresets } from './time-presets';
import { TimeTextField } from './time-text-field';

export type TimePickerProps = {
  value?: LocalTime | null;
  onChange: (value: LocalTime | null) => void;
  placeholder: string;
  hoursLabel: string;
  minutesLabel: string;
  timeInputLabel: string;
  timeInputPlaceholder?: string;
  presets?: LocalTime[];
  presetsLabel?: string;
  clearLabel?: string;
  minuteStep?: number;
  locale?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

export function TimePicker({
  value = null,
  onChange,
  placeholder,
  hoursLabel,
  minutesLabel,
  timeInputLabel,
  timeInputPlaceholder,
  presets,
  presetsLabel,
  clearLabel,
  minuteStep = 5,
  locale,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: TimePickerProps) {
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
  const display = value ? formatLocalTime(value, locale) : placeholder;
  const canClear = Boolean(clearLabel) && value !== null && !isDisabled;

  const hourOptions = useMemo(
    () => Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: formatHour(hour, locale) })),
    [locale],
  );

  const valueMinutes = value?.minute();

  const minuteOptions = useMemo(() => {
    const step = Math.min(60, Math.max(1, Math.floor(minuteStep)));
    const values = Array.from({ length: Math.ceil(60 / step) }, (_, index) => index * step);

    if (valueMinutes !== undefined && !values.includes(valueMinutes)) {
      values.push(valueMinutes);
      values.sort((a, b) => a - b);
    }

    return values.map((minute) => ({ value: minute, label: pad(minute) }));
  }, [minuteStep, valueMinutes]);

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
            <Clock aria-hidden />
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
        {name && <input type="hidden" name={name} value={value ? formatIsoLocalTime(value) : ''} />}
      </PickerWrapper>
      <Popover.Portal container={container}>
        <PickerContent align="start" sideOffset={6} collisionPadding={8} $compact aria-label={ariaLabel ?? placeholder}>
          <TimeColumns>
            <TimeColumn
              label={hoursLabel}
              options={hourOptions}
              selected={value?.hour() ?? null}
              onSelect={(hour) => onChange(LocalTime.of(hour, value?.minute() ?? 0))}
            />
            <TimeColumn
              label={minutesLabel}
              options={minuteOptions}
              selected={value?.minute() ?? null}
              onSelect={(minute) => onChange(LocalTime.of(value?.hour() ?? 0, minute))}
            />
          </TimeColumns>
          <PickerSection>
            <Clock aria-hidden />
            {presets && presets.length > 0 && (
              <TimePresets presets={presets} value={value} onSelect={onChange} locale={locale} label={presetsLabel} />
            )}
            <TimeTextField
              value={value}
              onChange={onChange}
              label={timeInputLabel}
              placeholder={timeInputPlaceholder}
              onEnter={() => setOpen(false)}
            />
          </PickerSection>
        </PickerContent>
      </Popover.Portal>
    </Popover.Root>
  );
}
