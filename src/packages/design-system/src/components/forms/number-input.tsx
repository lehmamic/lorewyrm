import { Minus, Plus } from 'lucide-react';
import { type KeyboardEvent, type Ref, useMemo, useState } from 'react';

import { ControlSize } from '../core/control-size';
import { useFieldControl } from './field-context';
import { NumberField, NumberGroup, StepButton } from './number-input.styled';

function decimalsOf(value: number): number {
  const text = String(value);
  const exponent = text.match(/e-(\d+)$/);

  if (exponent) {
    return Number(exponent[1]);
  }

  return text.includes('.') ? text.split('.')[1].length : 0;
}

function roundTo(value: number, decimals: number): number {
  return Number(value.toFixed(Math.min(decimals, 20)));
}

function numberFormatFor(locale: string | undefined) {
  const format = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 });
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';
  const group = parts.find((part) => part.type === 'group')?.value ?? '';
  const minus = parts.find((part) => part.type === 'minusSign')?.value ?? '-';

  return {
    format: (value: number) => format.format(value),
    parse: (text: string): number | null => {
      const normalized = text
        .trim()
        .split(group || '\u0000')
        .join('')
        .replace(/\s/g, '')
        .split(minus)
        .join('-')
        .split(decimal)
        .join('.');

      if (normalized === '') {
        return null;
      }

      const parsed = Number(normalized);
      return Number.isNaN(parsed) ? null : parsed;
    },
  };
}

export type NumberInputProps = {
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  decrementLabel: string;
  incrementLabel: string;
  size?: ControlSize;
  locale?: string;
  invalid?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  // The steps can be tabbed to and stay focusable at their limit.
  focusableSteps?: boolean;
  // Each keystroke commits, so a form can be submitted with Enter.
  commitsWhileTyping?: boolean;
  incrementDescribedBy?: string;
  className?: string;
  placeholder?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  ref?: Ref<HTMLInputElement>;
};

export function NumberInput({
  value,
  defaultValue = null,
  onValueChange,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  decrementLabel,
  incrementLabel,
  size = ControlSize.Medium,
  locale,
  invalid,
  disabled,
  className,
  ref,
  focusableSteps = false,
  commitsWhileTyping = false,
  incrementDescribedBy,
  ...props
}: NumberInputProps) {
  const [inner, setInner] = useState<number | null>(defaultValue);
  const current = value === undefined ? inner : value;
  const [draft, setDraft] = useState<string | null>(null);
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled,
  });

  const numberFormat = useMemo(() => numberFormatFor(locale), [locale]);
  const precision = Math.max(decimalsOf(step), Number.isFinite(min) ? decimalsOf(min) : 0);

  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  const commit = (next: number | null) => {
    const clamped = next === null ? null : clamp(next);

    if (value === undefined) {
      setInner(clamped);
    }

    onValueChange?.(clamped);
  };

  const draftValue = () => (draft === null ? current : numberFormat.parse(draft));

  const commitDraft = () => {
    if (draft !== null) {
      commit(numberFormat.parse(draft));
      setDraft(null);
    }
  };

  const stepBy = (direction: number) => {
    const base = draftValue() ?? (Number.isFinite(min) ? min : 0);
    setDraft(null);
    commit(roundTo(clamp(base + direction * step), precision));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const steps: Record<string, number> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

    if (event.key === 'Enter') {
      commitDraft();
    } else if (event.key in steps) {
      event.preventDefault();
      stepBy(steps[event.key]);
    } else if (event.key === 'Home' && Number.isFinite(min)) {
      event.preventDefault();
      commit(min);
    } else if (event.key === 'End' && Number.isFinite(max)) {
      event.preventDefault();
      commit(max);
    }
  };

  const isDisabled = Boolean(control.disabled);
  const isAtMin = current !== null && current <= min;
  const isAtMax = current !== null && current >= max;
  const stepState = (isAtLimit: boolean) =>
    focusableSteps
      ? { disabled: isDisabled, 'aria-disabled': isAtLimit || undefined }
      : { tabIndex: -1, disabled: isDisabled || isAtLimit };

  return (
    <NumberGroup data-size={size} className={className}>
      <StepButton
        type="button"
        {...stepState(isAtMin)}
        aria-label={decrementLabel}
        onClick={() => !isAtMin && stepBy(-1)}
      >
        <Minus aria-hidden />
      </StepButton>
      <NumberField
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        role="spinbutton"
        aria-valuenow={current ?? undefined}
        aria-valuemin={Number.isFinite(min) ? min : undefined}
        aria-valuemax={Number.isFinite(max) ? max : undefined}
        value={draft ?? (current === null ? '' : numberFormat.format(current))}
        onChange={(event) => {
          setDraft(event.target.value);
          if (commitsWhileTyping) {
            commit(numberFormat.parse(event.target.value));
          }
        }}
        onBlur={commitDraft}
        onKeyDown={onKeyDown}
        {...props}
        {...control}
      />
      <StepButton
        type="button"
        {...stepState(isAtMax)}
        aria-label={incrementLabel}
        aria-describedby={incrementDescribedBy}
        onClick={() => !isAtMax && stepBy(1)}
      >
        <Plus aria-hidden />
      </StepButton>
    </NumberGroup>
  );
}
