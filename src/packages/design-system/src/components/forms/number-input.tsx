import { Minus, Plus } from 'lucide-react';
import { useState, type KeyboardEvent, type Ref } from 'react';
import { ControlSize } from '../core/control-size';
import { useFieldControl } from './field-context';
import { NumberField, NumberGroup, StepButton } from './number-input.styled';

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
  invalid?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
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
  invalid,
  disabled,
  className,
  ref,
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

  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  const commit = (next: number | null) => {
    const clamped = next === null ? null : clamp(next);

    if (value === undefined) {
      setInner(clamped);
    }

    onValueChange?.(clamped);
  };

  const commitDraft = () => {
    if (draft !== null) {
      const parsed = Number(draft.replace(',', '.'));
      commit(draft.trim() === '' || Number.isNaN(parsed) ? null : parsed);
      setDraft(null);
    }
  };

  const stepBy = (direction: number) => {
    setDraft(null);
    commit(clamp((current ?? (Number.isFinite(min) ? min : 0)) + direction * step));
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

  return (
    <NumberGroup data-size={size} className={className}>
      <StepButton
        type="button"
        tabIndex={-1}
        aria-label={decrementLabel}
        disabled={isDisabled || (current !== null && current <= min)}
        onClick={() => stepBy(-1)}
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
        value={draft ?? (current === null ? '' : String(current))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitDraft}
        onKeyDown={onKeyDown}
        {...props}
        {...control}
      />
      <StepButton
        type="button"
        tabIndex={-1}
        aria-label={incrementLabel}
        disabled={isDisabled || (current !== null && current >= max)}
        onClick={() => stepBy(1)}
      >
        <Plus aria-hidden />
      </StepButton>
    </NumberGroup>
  );
}
