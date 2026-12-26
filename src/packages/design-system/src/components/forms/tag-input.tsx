import { type KeyboardEvent, useRef, useState } from 'react';

import { Tag } from '../data-display/tag';
import { useFieldControl } from './field-context';
import { TagInputField, TagInputRoot } from './tag-input.styled';

export type TagInputProps = {
  value: readonly string[];
  onChange: (value: string[]) => void;
  removeLabel: (tag: string) => string;
  placeholder?: string;
  maxCount?: number;
  maxLength?: number;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
};

export function TagInput({
  value,
  onChange,
  removeLabel,
  placeholder,
  maxCount = Number.POSITIVE_INFINITY,
  maxLength,
  disabled,
  id,
  className,
  'aria-label': label,
}: TagInputProps) {
  const control = useFieldControl({ id, disabled });
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const isFull = value.length >= maxCount;

  const add = () => {
    const tag = text.trim();
    setText('');
    if (tag && !isFull && !value.includes(tag)) {
      onChange([...value, tag]);
    }
  };

  const remove = (tag: string) => {
    onChange(value.filter((candidate) => candidate !== tag));
    inputRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if ((event.key === 'Enter' || event.key === ',') && text.trim()) {
      event.preventDefault();
      add();
    } else if (event.key === 'Backspace' && text === '' && value.length > 0) {
      remove(value.at(-1)!);
    }
  };

  return (
    <TagInputRoot
      className={className}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
          inputRef.current?.focus();
        }
      }}
    >
      {value.map((tag) =>
        control.disabled ? (
          <Tag key={tag} isWrapping>
            {tag}
          </Tag>
        ) : (
          <Tag key={tag} isWrapping onRemove={() => remove(tag)} removeLabel={removeLabel(tag)}>
            {tag}
          </Tag>
        ),
      )}
      <TagInputField
        ref={inputRef}
        {...control}
        aria-label={label}
        value={text}
        maxLength={maxLength}
        readOnly={isFull}
        placeholder={value.length === 0 ? placeholder : undefined}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={add}
      />
    </TagInputRoot>
  );
}
