import { useLingui } from '@lingui/react/macro';
import { HeartPlus, Pencil, Swords } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button, ControlSize, HitPointBar, IconButton, NumberInput, Text, TextSize } from '@lorewyrm/design-system';

import { AmountField, MaximumForm, VitalsActions, VitalsRoot } from './fight.styled';

const maximumPoints = 100_000;

type MaximumEditorProps = {
  name: string;
  max: number | null;
  onConfirm: (max: number | null) => void;
};

function MaximumEditor({ name, max, onConfirm }: MaximumEditorProps) {
  const { t } = useLingui();
  const [draft, setDraft] = useState(max);

  return (
    <MaximumForm
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm(draft === null ? null : Math.round(draft));
      }}
    >
      <Text size={TextSize.Small}>{t`Maximum`}</Text>
      <AmountField>
        <NumberInput
          aria-label={t`Maximum hit points of ${name}`}
          value={draft}
          onValueChange={setDraft}
          min={0}
          max={maximumPoints}
          decrementLabel={t`Less`}
          incrementLabel={t`More`}
        />
      </AmountField>
      <Button type="submit" aria-label={t`Set the maximum of ${name}`}>
        {t`Set`}
      </Button>
    </MaximumForm>
  );
}

type FighterVitalsProps = {
  name: string;
  max: number | null;
  damage: number;
  temporary?: number;
  onDamage: (points: number) => void;
  onHeal: (points: number) => void;
  onMaximumChange?: (max: number | null) => void;
};

export function FighterVitals({
  name,
  max,
  damage,
  temporary = 0,
  onDamage,
  onHeal,
  onMaximumChange,
}: FighterVitalsProps) {
  const { t } = useLingui();
  const [amount, setAmount] = useState<number | null>(null);
  const [isEditingMaximum, setIsEditingMaximum] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const current = max === null ? null : max - damage;
  const status =
    current === null
      ? t`${damage} damage taken`
      : temporary > 0
        ? t`${current} of ${max}, ${temporary} temporary`
        : t`${current} of ${max}`;

  const withAmount = (apply: (points: number) => void) => () => {
    if (amount === null) {
      amountRef.current?.focus();
      return;
    }
    apply(Math.round(amount));
    setAmount(null);
  };

  return (
    <VitalsRoot>
      {max !== null && current !== null ? (
        <HitPointBar
          label={t`Hit points of ${name}`}
          isLabelHidden
          current={current}
          max={max}
          valueLabel={status}
          temporaryLabel={temporary > 0 ? t`+${temporary} temporary` : undefined}
          action={
            onMaximumChange && (
              <IconButton
                size={ControlSize.ExtraSmall}
                label={t`Change the maximum of ${name}`}
                icon={<Pencil aria-hidden />}
                aria-expanded={isEditingMaximum}
                onClick={() => setIsEditingMaximum((isEditing) => !isEditing)}
              />
            )
          }
        />
      ) : (
        <Text size={TextSize.Small}>{status}</Text>
      )}
      {onMaximumChange && (max === null || isEditingMaximum) && (
        <MaximumEditor
          name={name}
          max={max}
          onConfirm={(next) => {
            onMaximumChange(next);
            setIsEditingMaximum(false);
            amountRef.current?.focus();
          }}
        />
      )}
      <VitalsActions>
        <AmountField>
          <NumberInput
            ref={amountRef}
            aria-label={t`Damage or healing for ${name}`}
            value={amount}
            onValueChange={setAmount}
            min={0}
            max={maximumPoints}
            decrementLabel={t`Less`}
            incrementLabel={t`More`}
          />
        </AmountField>
        <Button iconStart={<Swords aria-hidden />} aria-label={t`Damage ${name}`} onClick={withAmount(onDamage)}>
          {t`Damage`}
        </Button>
        <Button
          iconStart={<HeartPlus aria-hidden />}
          aria-label={t`Heal ${name}`}
          disabled={damage === 0}
          onClick={withAmount(onHeal)}
        >
          {t`Heal`}
        </Button>
      </VitalsActions>
    </VitalsRoot>
  );
}
