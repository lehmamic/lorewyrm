import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { SearchInput, Tabs, TabsContent, TabsList, TabsTrigger, Text, TextColor } from '@lorewyrm/design-system';
import type { PluginPack, Shop } from '@lorewyrm/plugin-api';

import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import { ShopCatalogueRoot } from './shop.styled';
import { type ShopItem, ShopTable } from './shop-table';

// From this many rows on the shop gets a search, as the lists of options do.
const longFrom = 13;

type ShopCatalogueProps = {
  shop: Shop;
  pack: PluginPack;
  items: readonly ShopItem[];
  left: number;
  onChange: (item: ShopItem, quantity: number) => void;
};

export function ShopCatalogue({ shop, pack, items, left, onChange }: ShopCatalogueProps) {
  const { t } = useLingui();
  const { typePluralLabel } = useEntryTypeLabels();
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const listed = shop.entries.types ?? [];
  const rank = (type: string) => (listed.indexOf(type) + 1 || listed.length + 1) - 1;
  const types = [...new Set(items.map(({ entry }) => entry.type))].sort((first, second) => rank(first) - rank(second));
  const type = chosen && types.includes(chosen) ? chosen : types[0];
  const term = search.trim().toLocaleLowerCase();
  const found = term ? items.filter(({ name }) => name.toLocaleLowerCase().includes(term)) : items;
  const labelOf = (of: string) => typePluralLabel(of, pack.entryTypes?.find((one) => one.type === of) ?? null);
  const tableOf = (of: string) => (
    <ShopTable
      key={of}
      label={labelOf(of)}
      shop={shop}
      views={pack.entryViews}
      items={found.filter(({ entry }) => entry.type === of)}
      left={left}
      onChange={onChange}
    />
  );
  const searchLabel = t`Search the shop`;

  return (
    <ShopCatalogueRoot>
      {items.length >= longFrom && (
        <SearchInput
          aria-label={searchLabel}
          placeholder={searchLabel}
          clearLabel={t`Clear the search`}
          value={search}
          onValueChange={setSearch}
        />
      )}
      {term ? (
        // A search reaches all types at once.
        found.length > 0 ? (
          types.filter((of) => found.some(({ entry }) => entry.type === of)).map(tableOf)
        ) : (
          <Text color={TextColor.Muted}>{t`Nothing in the shop matches this.`}</Text>
        )
      ) : types.length > 1 ? (
        <Tabs value={type} onValueChange={setChosen}>
          <TabsList aria-label={t`Kinds of goods`}>
            {types.map((of) => (
              <TabsTrigger key={of} value={of}>
                {labelOf(of)}
              </TabsTrigger>
            ))}
          </TabsList>
          {types.map((of) => (
            <TabsContent key={of} value={of}>
              {of === type && tableOf(of)}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        type && tableOf(type)
      )}
    </ShopCatalogueRoot>
  );
}
