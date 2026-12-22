import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { useState } from 'react';

import { Button, ControlSize, Text, TextColor, TextElement, TextSize, VisuallyHidden } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { type DiceExpression, formatAverage, formatDice, rollExpression } from './dice-expression';
import { LootRollResult } from './loot.styled';

export function LootRoll({ dice, label }: { dice: DiceExpression; label: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [result, setResult] = useState<number | null>(null);
  const expression = formatDice(dice, locale);
  const average = formatAverage(dice, locale);
  const total = result === null ? null : new Intl.NumberFormat(locale).format(result);

  return (
    <>
      <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
        {t`Average ${average}`}
      </Text>
      <Button
        size={ControlSize.Small}
        iconStart={<Dices aria-hidden />}
        aria-label={t`Roll ${label}: ${expression}`}
        onClick={() => setResult(rollExpression(dice))}
      >
        {expression}
      </Button>
      <LootRollResult role="status">
        {total !== null && (
          <>
            <VisuallyHidden>{t`${label}: rolled`} </VisuallyHidden>
            {total}
          </>
        )}
      </LootRollResult>
    </>
  );
}
