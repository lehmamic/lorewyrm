import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';
import type { FindEntry } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import type { StartingMoney } from './equipment-blocks';
import { moneyText } from './option-contents';

export function StartingMoneyLines({ money, find }: { money: readonly StartingMoney[]; find: FindEntry }) {
  const { t } = useLingui();
  const localize = useLocalize();

  return money.map(({ currency, total, parts }) => {
    const sum = moneyText(currency, total);
    const shares = parts
      .flatMap(({ ownerId, amount }) => {
        const owner = ownerId ? find(ownerId) : null;
        return owner ? [`${localize(owner.name)} ${moneyText(currency, amount)}`] : [];
      })
      .join(', ');
    return (
      <Text key={currency}>
        {t`Starting money: ${sum}`}
        {parts.length > 1 && shares && ` (${shares})`}
      </Text>
    );
  });
}
