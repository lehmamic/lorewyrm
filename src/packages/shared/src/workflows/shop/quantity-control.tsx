import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { useLocale } from '../../i18n/locale-provider';
import { QuantityInput, QuantityReason, QuantityRoot } from './shop.styled';

type QuantityControlProps = {
  name: string;
  quantity: number;
  bundle: number;
  max: number;
  // What is missing for one more, if the money does not reach for it.
  missing: string | null;
  onChange: (quantity: number) => void;
};

export function QuantityControl({ name, quantity, bundle, max, missing, onChange }: QuantityControlProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const reasonId = useId();

  return (
    <QuantityRoot>
      <QuantityInput
        aria-label={t`${name}: quantity`}
        decrementLabel={t`Remove ${name}`}
        incrementLabel={t`Add ${name}`}
        value={quantity}
        min={0}
        max={max}
        step={bundle}
        locale={locale}
        focusableSteps
        incrementDescribedBy={missing ? reasonId : undefined}
        onValueChange={(next) => next !== null && onChange(Math.max(0, Math.floor(next / bundle) * bundle))}
      />
      {missing && <QuantityReason id={reasonId}>{t`Needs ${missing} more`}</QuantityReason>}
    </QuantityRoot>
  );
}
