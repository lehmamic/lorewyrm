import { useLingui } from '@lingui/react/macro';

import { Field, NumberInput } from '@lorewyrm/design-system';

import { TermsRow } from './crafting.styled';

const maxAmount = 1_000_000_000;
const maxDays = 100_000;

const whole = (value: number | null) => (value === null ? null : Math.round(value));

type TermsFieldsProps = {
  coin: string;
  amount: number | null;
  onAmountChange: (amount: number | null) => void;
  amountError?: string;
  days: number | null;
  onDaysChange: (days: number | null) => void;
};

export function TermsFields({ coin, amount, onAmountChange, amountError, days, onDaysChange }: TermsFieldsProps) {
  const { t } = useLingui();

  return (
    <TermsRow>
      <Field label={t`Material cost (${coin})`} error={amountError}>
        <NumberInput
          value={amount}
          min={0}
          max={maxAmount}
          onValueChange={(value) => onAmountChange(whole(value))}
          decrementLabel={t`Lower material cost`}
          incrementLabel={t`Higher material cost`}
        />
      </Field>
      <Field label={t`Days`} description={t`For one person`}>
        <NumberInput
          value={days}
          min={1}
          max={maxDays}
          onValueChange={(value) => onDaysChange(whole(value))}
          decrementLabel={t`One day less`}
          incrementLabel={t`One day more`}
        />
      </Field>
    </TermsRow>
  );
}
