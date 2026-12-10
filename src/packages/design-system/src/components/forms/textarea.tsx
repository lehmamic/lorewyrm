import type { Ref, TextareaHTMLAttributes } from 'react';

import { useFieldControl } from './field-context';
import { StyledTextarea } from './textarea.styled';

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  autoResize?: boolean;
  minRows?: number;
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
};

export function Textarea({ autoResize, minRows = 3, invalid, rows, ...props }: TextareaProps) {
  const control = useFieldControl({
    id: props.id,
    'aria-describedby': props['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled: props.disabled,
  });

  return <StyledTextarea $autoResize={autoResize} $minRows={minRows} rows={rows ?? minRows} {...props} {...control} />;
}
