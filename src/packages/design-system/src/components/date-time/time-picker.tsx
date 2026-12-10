import { Clock, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useMemo, useRef, useState } from 'react';

import { useFieldControl, useFieldLabelId } from '../forms/field-context';
import { formatHour, formatIsoTime, type IsoTime, pad, parseIsoTime, toIsoTime } from './date-utils';
import { PickerClear, PickerContent, PickerSection, PickerTrigger, PickerValue, PickerWrapper } from './picker.styled';
import { TimeColumn } from './time-column';
import { TimeColumns } from './time-column.styled';
import { TimePresets } from './time-presets';
import { TimeTextField } from './time-text-field';

export type TimePickerProps = {
  value?: IsoTime | '';
  onChange: (value: IsoTime | '') => void;
  placeholder: string;
  hoursLabel: string;
  minutesLabel: string;
  timeInputLabel: string;
  timeInputPlaceholder?: string;
  presets?: IsoTime[];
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
  value = '',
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
  const parts = parseIsoTime(value);
  const display = parts ? formatIsoTime(value, locale) : placeholder;
  const canClear = Boolean(clearLabel) && parts !== null && !isDisabled;

  const hourOptions = useMemo(
    () => Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: formatHour(hour, locale) })),
    [locale],
  );

  const valueMinutes = parts?.minutes;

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
            data-empty={!parts}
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
              onChange('');
              triggerRef.current?.focus();
            }}
          >
            <X aria-hidden />
          </PickerClear>
        )}
        {name && <input type="hidden" name={name} value={value} />}
      </PickerWrapper>
      <Popover.Portal>
        <PickerContent align="start" sideOffset={6} collisionPadding={8} $compact aria-label={ariaLabel ?? placeholder}>
          <TimeColumns>
            <TimeColumn
              label={hoursLabel}
              options={hourOptions}
              selected={parts?.hours ?? null}
              onSelect={(hour) => onChange(toIsoTime(hour, parts?.minutes ?? 0))}
            />
            <TimeColumn
              label={minutesLabel}
              options={minuteOptions}
              selected={parts?.minutes ?? null}
              onSelect={(minute) => onChange(toIsoTime(parts?.hours ?? 0, minute))}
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
