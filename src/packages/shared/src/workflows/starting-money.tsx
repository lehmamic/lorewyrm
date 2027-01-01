import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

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

// The last lines that were settled, null as long as there were none
export function useSettledMoney(money: readonly StartingMoney[], isSettled: boolean): readonly StartingMoney[] | null {
  const [kept, setKept] = useState<{ key: string; money: readonly StartingMoney[] } | null>(null);
  const key = JSON.stringify(money);
  if (isSettled && kept?.key !== key) {
    setKept({ key, money });
  }
  return isSettled ? money : (kept?.money ?? null);
}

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
          return [startLevel > 1 ? t`start level ${startLevel}: ${share}` : t`other: ${share}`];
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
