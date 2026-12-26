import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';

import {
  Button,
  ButtonVariant,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionListLayout,
  DescriptionTerm,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Heading,
  HeadingSize,
  NumberInput,
} from '@lorewyrm/design-system';

import { RestForm, ReturnLists } from './rest-dialog.styled';

export type ReturnedRow = { key: string; name: string; count: number; isMark: boolean };

type RestDialogProps = {
  label: string;
  description?: string;
  spend?: { diceLabel: string; die: string | null; left: number };
  returnsOf: (dice: number) => readonly ReturnedRow[];
  onRest: (dice: number) => void;
  onClose: () => void;
  onReturnFocus: () => void;
};

export function RestDialog({ label, description, spend, returnsOf, onRest, onClose, onReturnFocus }: RestDialogProps) {
  const { t } = useLingui();
  const [dice, setDice] = useState<number | null>(0);
  const returns = returnsOf(dice ?? 0);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onRest(dice ?? 0);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={t`Close`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {description ?? (spend ? t`Choose how many dice to spend.` : t`Check what this rest gives back.`)}
          </DialogDescription>
        </DialogHeader>
        <RestForm onSubmit={submit}>
          <DialogBody>
            {spend && <DiceField {...spend} dice={dice} onChange={setDice} />}
            <ReturnLists aria-live="polite">
              <ReturnList title={t`You get back`} rows={returns.filter(({ isMark }) => !isMark)} />
              <ReturnList title={t`Marks removed`} rows={returns.filter(({ isMark }) => isMark)} />
            </ReturnLists>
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

function ReturnList({ title, rows }: { title: string; rows: readonly ReturnedRow[] }) {
  const titleId = useId();

  if (rows.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby={titleId}>
      <Heading level={3} size={HeadingSize.Small} id={titleId}>
        {title}
      </Heading>
      <DescriptionList layout={DescriptionListLayout.Rows}>
        {rows.map(({ key, name, count }) => (
          <DescriptionItem key={key}>
            <DescriptionTerm>{name}</DescriptionTerm>
            <DescriptionDetails>{count}</DescriptionDetails>
          </DescriptionItem>
        ))}
      </DescriptionList>
    </section>
  );
}

type DiceFieldProps = NonNullable<RestDialogProps['spend']> & {
  dice: number | null;
  onChange: (dice: number | null) => void;
};

function DiceField({ diceLabel, die, left, dice, onChange }: DiceFieldProps) {
  const { t } = useLingui();

  return (
    <Field label={t`${diceLabel} to spend`} description={die ? t`${left} left, ${die} each` : t`${left} left`}>
      <NumberInput
        value={dice}
        onValueChange={onChange}
        min={0}
        max={left}
        disabled={left === 0}
        decrementLabel={t`Less`}
        incrementLabel={t`More`}
      />
    </Field>
  );
}
