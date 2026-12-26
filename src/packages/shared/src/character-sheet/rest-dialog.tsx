import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  NumberInput,
} from '@lorewyrm/design-system';

import { RestForm } from './rest-dialog.styled';

type RestDialogProps = {
  label: string;
  description?: string;
  diceLabel: string;
  die: string | null;
  left: number;
  onRest: (dice: number) => void;
  onClose: () => void;
};

export function RestDialog({ label, description, diceLabel, die, left, onRest, onClose }: RestDialogProps) {
  const { t } = useLingui();
  const [dice, setDice] = useState<number | null>(0);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onRest(dice ?? 0);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t`Close`}>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{description ?? t`Choose how many dice to spend.`}</DialogDescription>
        </DialogHeader>
        <RestForm onSubmit={submit}>
          <DialogBody>
            <Field label={t`${diceLabel} to spend`} description={die ? t`${left} left, ${die} each` : t`${left} left`}>
              <NumberInput
                value={dice}
                onValueChange={setDice}
                min={0}
                max={left}
                disabled={left === 0}
                decrementLabel={t`Less`}
                incrementLabel={t`More`}
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
              {t`Cancel`}
            </Button>
            <Button type="submit" variant={ButtonVariant.Primary} iconStart={dice ? <Dices aria-hidden /> : undefined}>
              {dice ? t`Roll and rest` : t`Rest`}
            </Button>
          </DialogFooter>
        </RestForm>
      </DialogContent>
    </Dialog>
  );
}
