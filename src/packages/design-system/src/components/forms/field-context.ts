import { createContext, useContext } from 'react';

export type FieldContextValue = {
  id: string;
  labelId: string;
  descriptionId?: string;
  errorId?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
};

export const FieldContext = createContext<FieldContextValue | null>(null);

export type FieldControlProps = {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  'aria-required'?: true;
  disabled?: boolean;
};

export function useFieldControl(own: FieldControlProps = {}): FieldControlProps {
  const field = useContext(FieldContext);

  if (!field) {
    return own;
  }

  const describedBy = [own['aria-describedby'], field.descriptionId, field.errorId].filter(Boolean).join(' ');

  return {
    id: field.id,
    'aria-describedby': describedBy || undefined,
    'aria-invalid': own['aria-invalid'] ?? (field.invalid ? true : undefined),
    'aria-required': own['aria-required'] ?? (field.required ? true : undefined),
    disabled: own.disabled ?? (field.disabled || undefined),
  };
}

export function useFieldLabelId(): string | undefined {
  return useContext(FieldContext)?.labelId;
}
