import { useLingui } from '@lingui/react/macro';
import { type FormEvent, type ReactNode, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogSize,
  DialogTitle,
  Field,
  Select,
  type SelectOption,
  Spinner,
  Tone,
} from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { ChoiceForm } from './choice-dialog.styled';

type ChoiceDialogProps = {
  title: string;
  description: string;
  onClose: () => void;
  size?: DialogSize;
  children: ReactNode;
  onReturnFocus?: () => void;
};

export function ChoiceDialog({ title, description, size, onClose, onReturnFocus, children }: ChoiceDialogProps) {
  const { t } = useLingui();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={t`Close`}
        size={size}
        onCloseAutoFocus={
          onReturnFocus &&
          ((event) => {
            event.preventDefault();
            onReturnFocus();
          })
        }
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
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
      </DialogContent>
    </Dialog>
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
