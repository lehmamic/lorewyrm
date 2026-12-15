import type { LocalTime } from '@js-joda/core';
import { type KeyboardEvent, useEffect, useState } from 'react';

import { formatTimeInput, normalizeTimeInput } from './date-utils';
import { TimeTextInput } from './picker.styled';

type TimeTextFieldProps = {
  value: LocalTime | null;
  onChange: (value: LocalTime) => void;
  label: string;
  placeholder?: string;
  name?: string;
  onEnter?: () => void;
};

export function TimeTextField({ value, onChange, label, placeholder, name = 'time', onEnter }: TimeTextFieldProps) {
  const text = value ? formatTimeInput(value) : '';
  const [draft, setDraft] = useState(text);

  useEffect(() => {
    setDraft(text);
  }, [text]);

  const commit = () => {
    const normalized = normalizeTimeInput(draft, { partial: true });

    if (normalized) {
      setDraft(formatTimeInput(normalized));

      if (!normalized.equals(value)) {
        onChange(normalized);
      }
    } else {
      setDraft(text);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
      onEnter?.();
    }
  };

  return (
    <TimeTextInput
      type="text"
      name={name}
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      maxLength={5}
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(event) => {
        const next = event.target.value.replace(/[^\d:.h]/g, '');
        setDraft(next);
        const isComplete = /^\d{4}$/.test(next) || /^\d{1,2}[:.h]\d{2}$/.test(next);
        const normalized = isComplete ? normalizeTimeInput(next) : null;

        if (normalized && !normalized.equals(value)) {
          onChange(normalized);
        }
      }}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}
