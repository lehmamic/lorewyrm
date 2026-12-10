import { CircleAlert } from 'lucide-react';
import { type ReactNode, useId, useMemo } from 'react';

import { FieldDescription, FieldError, FieldRoot } from './field.styled';
import { FieldContext } from './field-context';
import { Label } from './label';

export type FieldProps = {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
};

export function Field({
  label,
  description,
  error,
  required = false,
  disabled = false,
  id,
  className,
  children,
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? `${generatedId}-control`;
  const labelId = `${generatedId}-label`;
  const descriptionId = description ? `${generatedId}-description` : undefined;
  const errorId = `${generatedId}-error`;
  const invalid = Boolean(error);

  const value = useMemo(
    () => ({
      id: controlId,
      labelId,
      descriptionId,
      errorId: invalid ? errorId : undefined,
      invalid,
      required,
      disabled,
    }),
    [controlId, labelId, descriptionId, errorId, invalid, required, disabled],
  );

  return (
    <FieldContext.Provider value={value}>
      <FieldRoot className={className}>
        <Label id={labelId} htmlFor={controlId} required={required} disabled={disabled}>
          {label}
        </Label>
        {children}
        {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
        <FieldError id={errorId} aria-live="polite">
          {invalid && (
            <>
              <CircleAlert aria-hidden />
              {error}
            </>
          )}
        </FieldError>
      </FieldRoot>
    </FieldContext.Provider>
  );
}
