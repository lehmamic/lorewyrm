import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';
import type { FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import type { StartingMoney } from './equipment-blocks';
import { moneyText } from './option-contents';

type StartingMoneyLinesProps = {
  money: readonly StartingMoney[];
  startLevel?: number;
  pack: PluginPack;
  find: FindEntry;
};

export function StartingMoneyLines({ money, startLevel = 1, pack, find }: StartingMoneyLinesProps) {
  const { t } = useLingui();
  const localize = useLocalize();

  return money.map(({ currency, total, parts }) => {
    const textOf = (amount: number) => moneyText({ currency, amount }, { pack, localize });
    const sum = textOf(total);
    const shares = parts
      .flatMap(({ source, amount }) => {
        const share = textOf(amount);
        if (source.kind === 'shop') {
          return [startLevel > 1 ? t`starting at level ${startLevel} ${share}` : t`other ${share}`];
        }
        const owner = source.ownerId ? find(source.ownerId) : null;
        return owner ? [`${localize(owner.name)} ${share}`] : [];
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
