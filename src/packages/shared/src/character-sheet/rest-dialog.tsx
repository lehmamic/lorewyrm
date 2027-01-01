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

import { RestForm, ReturnLists, ReturnNote } from './rest-dialog.styled';
import type { DiceCounts } from './rest-spends';

export type ReturnedRow = { key: string; name: string; note?: string; count: number; isMark: boolean };

export type SpendableDice = { resource: string; diceLabel: string; die: string | null; left: number };

type RestDialogProps = {
  label: string;
  description?: string;
  spends: readonly SpendableDice[];
  returnsOf: (dice: DiceCounts) => readonly ReturnedRow[];
  onRest: (dice: DiceCounts) => void;
  onClose: () => void;
  onReturnFocus: () => void;
};

export function RestDialog({ label, description, spends, returnsOf, onRest, onClose, onReturnFocus }: RestDialogProps) {
  const { t } = useLingui();
  const [entered, setEntered] = useState<Readonly<Record<string, number | null>>>({});
  const dice = Object.fromEntries(spends.map(({ resource }) => [resource, entered[resource] ?? 0]));
  const returns = returnsOf(dice);
  const rolls = Object.values(dice).some((count) => count > 0);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onRest(dice);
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
            {description ??
              (spends.length > 0 ? t`Choose how many dice to spend.` : t`Check what this rest gives back.`)}
          </DialogDescription>
        </DialogHeader>
        <RestForm onSubmit={submit}>
          <DialogBody>
            {spends.map((spend) => (
              <DiceField
                key={spend.resource}
                {...spend}
                isOnlyKind={spends.length === 1}
                dice={entered[spend.resource] === undefined ? 0 : entered[spend.resource]}
                onChange={(count) => setEntered((current) => ({ ...current, [spend.resource]: count }))}
              />
            ))}
            <ReturnLists aria-live="polite">
              <ReturnList title={t`You get back`} rows={returns.filter(({ isMark }) => !isMark)} />
              <ReturnList title={t`Marks removed`} rows={returns.filter(({ isMark }) => isMark)} />
            </ReturnLists>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
              {t`Cancel`}
            </Button>
            <Button type="submit" variant={ButtonVariant.Primary} iconStart={rolls ? <Dices aria-hidden /> : undefined}>
              {rolls ? t`Roll and rest` : t`Rest`}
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
        {rows.map(({ key, name, note, count }) => (
          <DescriptionItem key={key}>
            <DescriptionTerm>
              {name}
              {note && <ReturnNote>{note}</ReturnNote>}
            </DescriptionTerm>
            <DescriptionDetails>{count}</DescriptionDetails>
          </DescriptionItem>
        ))}
      </DescriptionList>
    </section>
  );
}

type DiceFieldProps = Omit<SpendableDice, 'resource'> & {
  isOnlyKind: boolean;
  dice: number | null;
  onChange: (dice: number | null) => void;
};

function DiceField({ diceLabel, die, left, isOnlyKind, dice, onChange }: DiceFieldProps) {
  const { t } = useLingui();

  return (
    <Field label={t`${diceLabel} to spend`} description={die ? t`${left} left, ${die} each` : t`${left} left`}>
      <NumberInput
        value={dice}
        onValueChange={onChange}
        min={0}
        max={left}
        disabled={left === 0}
        decrementLabel={isOnlyKind ? t`Less` : t`Less: ${diceLabel}`}
        incrementLabel={isOnlyKind ? t`More` : t`More: ${diceLabel}`}
      />
    </Field>
  );
}
