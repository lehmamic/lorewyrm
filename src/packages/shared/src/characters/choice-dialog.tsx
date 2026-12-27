import { useLingui } from '@lingui/react/macro';
import { type FormEvent, type ReactNode, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  DialogBody,
  DialogFooter,
  Field,
  Select,
  type SelectOption,
  Spinner,
  Tone,
} from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { ChoiceDialogFrame, type ChoiceDialogProps } from './choice-dialog-frame';
import { ChoiceForm } from './choice-dialog.styled';

export function DialogQueryBoundary({ children }: { children: ReactNode }) {
  const { t } = useLingui();

  return (
    <QueryBoundary
      fallback={
        <DialogBody>
          <Spinner label={t`Loading`} />
        </DialogBody>
      }
      errorFallback={
        <DialogBody>
          <Alert
            tone={Tone.Danger}
            title={t`This could not be loaded`}
            description={t`Check your connection and try again.`}
          />
        </DialogBody>
      }
    >
      {children}
    </QueryBoundary>
  );
}

export function ChoiceDialog({ children, ...props }: ChoiceDialogProps) {
  return (
    <ChoiceDialogFrame {...props}>
      <DialogQueryBoundary>{children}</DialogQueryBoundary>
    </ChoiceDialogFrame>
  );
}

type ChoiceFieldsProps = {
  label: string;
  options: SelectOption[];
  initialValue?: string;
  hintOf?: (value: string) => string | undefined;
  emptyText: string;
  submitLabel: string;
  isProcessing: boolean;
  onSubmit: (value: string) => void;
  onClose: () => void;
};

export function ChoiceFields({
  label,
  options,
  initialValue,
  hintOf,
  emptyText,
  submitLabel,
  isProcessing,
  onSubmit,
  onClose,
}: ChoiceFieldsProps) {
  const { t } = useLingui();
  const [selected, setSelected] = useState(initialValue ?? (options.length === 1 ? options[0]!.value : ''));
  const value = options.some((option) => option.value === selected) ? selected : '';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value) {
      onSubmit(value);
    }
  };

  return (
    <ChoiceForm onSubmit={submit}>
      <DialogBody>
        {options.length > 0 ? (
          <Field label={label} description={value ? hintOf?.(value) : undefined}>
            <Select options={options} value={value} onValueChange={setSelected} placeholder={t`Please choose`} />
          </Field>
        ) : (
          <Alert tone={Tone.Info} title={emptyText} />
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
          {t`Cancel`}
        </Button>
        {options.length > 0 && (
          <Button type="submit" variant={ButtonVariant.Primary} disabled={!value} isLoading={isProcessing}>
            {submitLabel}
          </Button>
        )}
      </DialogFooter>
    </ChoiceForm>
  );
}
