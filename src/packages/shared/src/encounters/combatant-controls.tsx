import { useLingui } from '@lingui/react/macro';

import { ControlSize, NumberInput, SegmentedControl } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import type { CombatantRow } from './combatant-row';
import { CombatantSide } from './combatant-side';

const maxQuantity = 50;

type CombatantQuantityProps = Pick<CombatantRow, 'name' | 'quantity'> & {
  disabled?: boolean;
  onChange: (quantity: number) => void;
};

export function CombatantQuantity({ name, quantity, disabled, onChange }: CombatantQuantityProps) {
  const { t } = useLingui();
  const { locale } = useLocale();

  return (
    <NumberInput
      aria-label={t`Number of ${name}`}
      decrementLabel={t`One less`}
      incrementLabel={t`One more`}
      min={1}
      max={maxQuantity}
      size={ControlSize.Small}
      locale={locale}
      disabled={disabled}
      value={quantity}
      onValueChange={(next) => next !== null && next !== quantity && onChange(Math.round(next))}
    />
  );
}

type CombatantSideChoiceProps = Pick<CombatantRow, 'name' | 'side'> & {
  disabled?: boolean;
  onChange: (side: CombatantSide) => void;
};

export function CombatantSideChoice({ name, side, disabled, onChange }: CombatantSideChoiceProps) {
  const { t } = useLingui();

  return (
    <SegmentedControl
      aria-label={t`Side of ${name}`}
      size={ControlSize.Small}
      disabled={disabled}
      options={[
        { value: CombatantSide.Enemy, label: t`Enemy` },
        { value: CombatantSide.Ally, label: t`Ally` },
      ]}
      value={side}
      onValueChange={(next) => next !== side && onChange(next as CombatantSide)}
    />
  );
}
