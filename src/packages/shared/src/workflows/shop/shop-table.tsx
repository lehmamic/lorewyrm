import { useLingui } from '@lingui/react/macro';
import { Fragment } from 'react';

import { Badge, TableBody, TableHead, TableHeader, TableRow } from '@lorewyrm/design-system';
import type { PluginPack, Shop, ShopOffer } from '@lorewyrm/plugin-api';

import { useEntryView } from '../../compendium/use-entry-view';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { unitAtValue } from '../../measures/convert-labelled';
import { useMeasures } from '../../measures/use-measures';
import type { RuleEntry } from '../../rule-engine/rule-entries/rule-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { QuantityControl } from './quantity-control';
import { ShopBadges, ShopCell, ShopCellLabel, ShopGroup, ShopRow, ShopTableRoot } from './shop.styled';
import { maxQuantity, moneyText } from './shop-text';

export type ShopItem = {
  key: string;
  name: string;
  entry: RuleEntry['entry'];
  offer: ShopOffer;
  group: string | null;
  quantity: number;
};

type ShopTableProps = {
  label: string;
  shop: Shop;
  views: PluginPack['entryViews'];
  items: readonly ShopItem[];
  left: number;
  onChange: (item: ShopItem, quantity: number) => void;
};

const weightId = 'weight';

// Why: the explicit roles keep the table semantics where the rows are stacked with CSS in a narrow area.
export function ShopTable({ label, shop, views, items, left, onChange }: ShopTableProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const entryView = useEntryView();

  const rows = items.map((item) => {
    const { type, data } = item.entry;
    const view = views?.[type];
    const values = entryView(type, view, data);
    // The column of the price shows the offer, a fact of the same data would say it twice.
    const priced = view?.facts?.filter(({ path }) => path === shop.price).map(({ id }) => id) ?? [];
    const facts = (values?.facts ?? [])
      .filter(({ id }) => !priced.includes(id))
      .map((fact) => {
        if (fact.isVerbatim) {
          return fact;
        }
        // The unit stands at each value, a converted one differs from row to row.
        const shown = unitAtValue(measures.labelled({ label: fact.label, value: fact.value }));
        return { ...fact, label: shown.label, value: measures.text(shown.value) };
      });
    return { item, facts, badges: values?.badges ?? [] };
  });
  const order = [...new Set(items.flatMap(({ entry }) => views?.[entry.type]?.facts?.map(({ id }) => id) ?? []))];
  const found = new Map(rows.flatMap(({ facts }) => facts.map((fact) => [fact.id, fact.label])));
  const columns = [...found]
    .map(([id, title]) => ({ id, title }))
    .sort((first, second) => order.indexOf(first.id) - order.indexOf(second.id));
  const span = columns.length + 3;

  return (
    <ShopTableRoot role="table" aria-label={label}>
      <TableHeader role="rowgroup">
        <TableRow role="row">
          <TableHead role="columnheader">{t`Name`}</TableHead>
          {columns.map(({ id, title }) => (
            <TableHead key={id} role="columnheader">
              {measures.text(title)}
            </TableHead>
          ))}
          <TableHead role="columnheader">{t({ message: 'Price', context: 'items' })}</TableHead>
          <TableHead role="columnheader">{t({ message: 'Quantity', context: 'items' })}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody role="rowgroup">
        {rows.map(({ item, facts, badges }, index) => {
          const { key, name, entry, offer, group, quantity } = item;
          const bundle = offer.bundle ?? 1;
          const isShort = offer.worth > Math.max(0, left);
          // In a narrow area only one value stays: the first that is no weight, else the weight.
          const primary = (facts.find(({ id }) => id !== weightId) ?? facts[0])?.id;
          return (
            <Fragment key={key}>
              {group && group !== rows[index - 1]?.item.group && (
                <ShopGroup role="row">
                  <th role="columnheader" colSpan={span} aria-colspan={span}>
                    {group}
                  </th>
                </ShopGroup>
              )}
              <ShopRow role="row">
                <ShopCell role="rowheader" data-column="name">
                  <EntryName entryId={entry.id}>{name}</EntryName>
                  {badges.length > 0 && (
                    <ShopBadges>
                      {badges.map((badge) => (
                        <Badge key={badge.id}>{badge.label}</Badge>
                      ))}
                    </ShopBadges>
                  )}
                </ShopCell>
                {columns.map((column) => {
                  const fact = facts.find(({ id }) => id === column.id);
                  return (
                    <ShopCell key={column.id} role="cell" data-column={column.id === primary ? 'primary' : 'fact'}>
                      {fact && (
                        <>
                          <ShopCellLabel aria-hidden>{`${measures.text(fact.label)}: `}</ShopCellLabel>
                          <PluginText self={entry.id} isTermList={fact.isTermList}>
                            {fact.value}
                          </PluginText>
                        </>
                      )}
                    </ShopCell>
                  );
                })}
                <ShopCell role="cell" data-column="price">
                  {`${offer.price.amount} ${localize(shop.currencies.find(({ key: coin }) => coin === offer.price.currency)!.label)}`}
                </ShopCell>
                <ShopCell role="cell" data-column="quantity">
                  <QuantityControl
                    name={name}
                    quantity={quantity}
                    bundle={bundle}
                    max={maxQuantity(offer.worth, bundle, quantity, left)}
                    missing={isShort ? moneyText(shop, offer.worth - left, localize) : null}
                    onChange={(next) => onChange(item, next)}
                  />
                </ShopCell>
              </ShopRow>
            </Fragment>
          );
        })}
      </TableBody>
    </ShopTableRoot>
  );
}
