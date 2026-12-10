import { Search, X } from 'lucide-react';
import { type ChangeEvent, type InputHTMLAttributes, type Ref, useRef, useState } from 'react';

import { ControlSize } from '../core/control-size';
import { useFieldControl } from './field-context';
import { GroupedInput, InputGroup } from './input.styled';
import { ClearButton } from './search-input.styled';

export type SearchInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'size' | 'type' | 'value' | 'defaultValue'
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  clearLabel?: string;
  size?: ControlSize;
  ref?: Ref<HTMLInputElement>;
};

export function SearchInput({
  value,
  defaultValue,
  onValueChange,
  onChange,
  clearLabel,
  size = ControlSize.Medium,
  className,
  ref,
  ...props
}: SearchInputProps) {
  const [inner, setInner] = useState(defaultValue ?? '');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const current = value ?? inner;
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    disabled: props.disabled,
  });

  const setRefs = (node: HTMLInputElement | null) => {
    inputRef.current = node;

    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  };

  const update = (next: string) => {
    if (value === undefined) {
      setInner(next);
    }

    onValueChange?.(next);
  };

  return (
    <InputGroup data-size={size} $disabled={control.disabled} className={className}>
      <Search aria-hidden />
      <GroupedInput
        ref={setRefs}
        type="search"
        autoComplete="off"
        spellCheck={false}
        value={current}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onChange?.(event);
          update(event.target.value);
        }}
        {...props}
        {...control}
      />
      {clearLabel && current !== '' && !control.disabled && (
        <ClearButton
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            update('');
            inputRef.current?.focus();
          }}
        >
          <X aria-hidden />
        </ClearButton>
      )}
    </InputGroup>
  );
}
