import { useLingui } from '@lingui/react/macro';
import { HeartPlus, Pencil, ShieldPlus, Swords, X } from 'lucide-react';
import { useState } from 'react';

import { Button, ControlSize, HitPointBar, IconButton, NumberInput, Text, TextSize } from '@lorewyrm/design-system';

import type { PointsChange } from '../character-sheet/hit-points';
import { TemporaryChoice } from '../character-sheet/temporary-choice';
import { useTemporaryChoice } from '../character-sheet/use-temporary-choice';
import { AmountField, MaximumForm, TextVitals, VitalsActions, VitalsRoot } from './fight.styled';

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
  temporary: number;
  onChange: (change: PointsChange) => void;
  onMaximumChange?: (max: number | null) => void;
};

export function FighterVitals({ name, max, damage, temporary, onChange, onMaximumChange }: FighterVitalsProps) {
  const { t } = useLingui();
  const [isEditingMaximum, setIsEditingMaximum] = useState(false);
  const {
    amount,
    setAmount,
    amountRef,
    choice,
    damage: dealDamage,
    heal,
    setTemporary,
    removeTemporary,
  } = useTemporaryChoice({ temporary, apply: onChange });
  const current = max === null ? null : max - damage;
  const status =
    current === null
      ? temporary > 0
        ? t`${damage} damage taken, ${temporary} temporary`
        : t`${damage} damage taken`
      : temporary > 0
        ? t`${current} of ${max}, ${temporary} temporary`
        : t`${current} of ${max}`;
  const remove = temporary > 0 && (
    <IconButton
      size={ControlSize.ExtraSmall}
      label={t`Remove the temporary hit points of ${name}`}
      icon={<X aria-hidden />}
      onClick={removeTemporary}
    />
  );

  return (
    <VitalsRoot>
      {max !== null && current !== null ? (
        <HitPointBar
          label={t`Hit points of ${name}`}
          isLabelHidden
          current={current}
          max={max}
          valueLabel={status}
          temporary={
            temporary > 0 ? { points: temporary, label: t`+${temporary} temporary`, action: remove } : undefined
          }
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
        <TextVitals>
          <Text size={TextSize.Small}>{status}</Text>
          {remove}
        </TextVitals>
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
        <Button iconStart={<Swords aria-hidden />} aria-label={t`Damage ${name}`} onClick={dealDamage}>
          {t`Damage`}
        </Button>
        <Button
          iconStart={<HeartPlus aria-hidden />}
          aria-label={t`Heal ${name}`}
          disabled={damage === 0}
          onClick={heal}
        >
          {t`Heal`}
        </Button>
        <Button
          iconStart={<ShieldPlus aria-hidden />}
          aria-label={t`Set temporary hit points of ${name}`}
          onClick={setTemporary}
        >
          {t`Set temporary`}
        </Button>
      </VitalsActions>
      {choice && <TemporaryChoice choice={choice} owner={name} />}
    </VitalsRoot>
  );
}
