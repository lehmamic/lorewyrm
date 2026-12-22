import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  Field,
  IconButton,
  NumberInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@lorewyrm/design-system';

import { PopoverForm, PopoverFormActions } from './value-popover.styled';

type ValuePopoverProps = {
  label: string;
  fieldLabel: string;
  value: number | null;
  min?: number;
  submitLabel: string;
  onSubmit: (value: number) => void;
  onReset?: () => void;
};

export function ValuePopover({ label, fieldLabel, value, min, submitLabel, onSubmit, onReset }: ValuePopoverProps) {
  const { t } = useLingui();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<number | null>(value);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft !== null) {
      onSubmit(draft);
      setIsOpen(false);
    }
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={(next) => {
        setDraft(value);
        setIsOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <IconButton label={label} icon={<Pencil aria-hidden />} size={ControlSize.Small} tooltip={false} />
      </PopoverTrigger>
      <PopoverContent aria-label={label}>
        <PopoverForm onSubmit={submit}>
          <Field label={fieldLabel}>
            <NumberInput
              value={draft}
              onValueChange={setDraft}
              min={min}
              decrementLabel={t`Less`}
              incrementLabel={t`More`}
            />
          </Field>
          <PopoverFormActions>
            {onReset && (
              <Button
                type="button"
                variant={ButtonVariant.Ghost}
                size={ControlSize.Small}
                onClick={() => {
                  onReset();
                  setIsOpen(false);
                }}
              >
                {t`Use the calculated value`}
              </Button>
            )}
            <Button type="submit" variant={ButtonVariant.Primary} size={ControlSize.Small}>
              {submitLabel}
            </Button>
          </PopoverFormActions>
        </PopoverForm>
      </PopoverContent>
    </Popover>
  );
}
