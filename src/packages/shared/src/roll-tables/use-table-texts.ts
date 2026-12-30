import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import type { LocalizedText, RollTableCount, RollTableRow } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { localizeDice } from '../loot/dice-expression';
import { countedName } from '../loot/loot-item';
import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { handedItemsOf, type HandOverTexts } from './handed-items';
import type { RolledTable } from './rolled-table';
import type { TableEntries } from './table-entry';

export function useTableTexts(entries: TableEntries) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const measures = useMeasures();

  return useMemo(() => {
    const number = new Intl.NumberFormat(locale);
    const handOver: HandOverTexts = { localize, money: (amount, currency) => `${number.format(amount)} ${currency}` };
    const display = (text: LocalizedText) => measures.text(localize(text), locale);
    const entryName = (id: string) => entries.get(id)?.name ?? t`Unknown entry (${id})`;
    const tableName = (id: string) => entries.get(id)?.name ?? t`Unknown table (${id})`;
    const count = (value: RollTableCount | undefined) =>
      value === undefined || value === 1 ? '' : `${localizeDice(String(value), locale)} \u00d7 `;
    const moneyDice = (money: string, times: number | undefined, currency: LocalizedText) => {
      const factor = times === undefined || times === 1 ? '' : ` \u00d7 ${number.format(times)}`;
      return `${localizeDice(money, locale)}${factor} ${localize(currency)}`;
    };
    const range = ({ when }: RollTableRow) =>
      typeof when === 'number' || when.min === when.max
        ? number.format(typeof when === 'number' ? when : when.min)
        : `${number.format(when.min)}\u2013${number.format(when.max)}`;

    return {
      handOver,
      display,
      entryName,
      tableName,
      count,
      moneyDice,
      range,
      money: (amount: number, currency: LocalizedText) => handOver.money(amount, localize(currency)),
      // A single die says its sides only, such as d20.
      dice: (expression: string) => localizeDice(expression, locale).replace(/^1(?=\p{L})/u, ''),
      row: ({ results }: RollTableRow) =>
        results
          .map((result) => {
            if ('text' in result) {
              return display(result.text);
            }
            if ('money' in result) {
              return moneyDice(result.money, result.times, result.currency);
            }
            return 'entry' in result
              ? `${count(result.count)}${entryName(result.entry)}`
              : `${count(result.count)}${tableName(result.table)}`;
          })
          .join(', '),
      summary: ({ results }: RolledTable) =>
        handedItemsOf(results, entries, { ...handOver, localize: display })
          .map((item) => countedName(item.count, item.name))
          .join(', '),
    };
  }, [entries, locale, localize, measures, t]);
}

export type TableTexts = ReturnType<typeof useTableTexts>;
