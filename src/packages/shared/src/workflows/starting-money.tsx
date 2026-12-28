import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';
import type { FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import type { StartingMoney } from './equipment-blocks';
import { moneyText } from './option-contents';

type StartingMoneyLinesProps = { money: readonly StartingMoney[]; pack: PluginPack; find: FindEntry };

export function StartingMoneyLines({ money, pack, find }: StartingMoneyLinesProps) {
  const { t } = useLingui();
  const localize = useLocalize();

  return money.map(({ currency, total, parts }) => {
    const textOf = (amount: number) => moneyText({ currency, amount }, { pack, localize });
    const sum = textOf(total);
    const shares = parts
      .flatMap(({ ownerId, amount }) => {
        const owner = ownerId ? find(ownerId) : null;
        return owner ? [`${localize(owner.name)} ${textOf(amount)}`] : [];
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
