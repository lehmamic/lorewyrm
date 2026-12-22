import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';

import {
  Combobox,
  ControlSize,
  IconButton,
  NumberInput,
  Switch,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';
import { type InventoryItem, rarityOf } from '@lorewyrm/plugin-api';

import { EntryRarityBadge, EntryRarityName } from '../../compendium/entry-rarity';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { EntryDetailsButton } from '../../workflows/entry-details-button';
import { inventoryOf, itemName, type ShownItem, shownItems } from '../sheet-content';
import { EntryList, FieldBlock } from '../sheet-field.styled';
import { useSheetPlay } from '../sheet-play';
import { ItemControls, ItemName, ItemRow } from './inventory-widget.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

function withoutSlot(item: InventoryItem): InventoryItem {
  const { slot: _slot, ...kept } = item as InventoryItem & { slot?: string };
  return kept as InventoryItem;
}

function freeId(prefix: string, taken: Readonly<Record<string, unknown>>): string {
  let number = 1;
  while (Object.hasOwn(taken, `${prefix}-${number}`)) {
    number += 1;
  }
  return `${prefix}-${number}`;
}

export function InventoryWidget(props: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const { field, label, character, data, pack, localize } = props;
  const items = shownItems(props);
  const { items: offered } = useOfferedEntries(pack, play && !play.isFrozen ? field.from : undefined);
  const options = offered.map(({ entry }) => ({ value: entry.id, label: localize(entry.name) }));
  const inventory = inventoryOf(character, data.stats);

  const patchOf = (changes: Record<string, unknown>) =>
    character.play?.inventory
      ? changes
      : {
          ...Object.fromEntries(Object.entries(inventory).map(([id, item]) => [id, withoutSlot(item)])),
          ...Object.fromEntries(
            Object.entries(changes).map(([id, change]) => [
              id,
              change && inventory[id] ? { ...withoutSlot(inventory[id]), ...change } : change,
            ]),
          ),
        };
  const change = (changes: Record<string, unknown>) => play?.change({ inventory: patchOf(changes) });

  const nameOf = (item: ShownItem) => itemName(item, localize);

  const equip = ({ id, slot }: ShownItem, isEquipped: boolean) => {
    const replaced = items.filter((other) => isEquipped && slot && other.id !== id && other.slot === slot);
    change({
      ...Object.fromEntries(replaced.map((other) => [other.id, { equipped: false }])),
      [id]: { equipped: isEquipped },
    });
  };
  const add = (entryId: string) => {
    const owned = items.find(({ item }) => 'entry' in item && item.entry === entryId);
    change(
      owned
        ? { [owned.id]: { quantity: owned.quantity + 1 } }
        : { [freeId(entryId.split(':').slice(1).join('-'), inventory)]: { entry: entryId, quantity: 1 } },
    );
  };

  return (
    <FieldBlock>
      <Labelled label={label}>
        {items.length === 0 ? (
          <Text>{missingValue}</Text>
        ) : (
          <EntryList aria-label={label}>
            {items.map((shown) => {
              const name = nameOf(shown);
              const found = shown.entry && rarityOf(pack, shown.entry);
              const rarity = found && { level: found.level, name: localize(found.name) };
              return (
                <ItemRow key={shown.id}>
                  <ItemName>
                    <EntryRarityName rarity={rarity}>{name}</EntryRarityName>
                    {!play && shown.quantity > 1 && ` ×${shown.quantity}`}
                    {!play && shown.isEquipped && ` · ${t`Equipped`}`}
                    <EntryRarityBadge rarity={rarity} />
                    {shown.entry && <EntryDetailsButton entryId={shown.entry.id} name={name} />}
                  </ItemName>
                  {play && (
                    <ItemControls>
                      {shown.isEquipped !== null && (
                        <Switch
                          aria-label={t`Equip ${name}`}
                          label={t`Equipped`}
                          checked={shown.isEquipped}
                          disabled={play.isFrozen}
                          onCheckedChange={(next) => equip(shown, next)}
                        />
                      )}
                      <NumberInput
                        aria-label={t`Quantity of ${name}`}
                        size={ControlSize.Small}
                        value={shown.quantity}
                        min={1}
                        onValueChange={(next) => next !== null && change({ [shown.id]: { quantity: next } })}
                        decrementLabel={t`One ${name} less`}
                        incrementLabel={t`One ${name} more`}
                      />
                      <IconButton
                        label={t`Remove ${name}`}
                        icon={<Trash2 aria-hidden />}
                        onClick={() =>
                          play.changeWithUndo({
                            title: t`Removed ${name}`,
                            patch: { inventory: patchOf({ [shown.id]: null }) },
                            undoPatch: { inventory: { [shown.id]: withoutSlot(shown.item) } },
                          })
                        }
                      />
                    </ItemControls>
                  )}
                </ItemRow>
              );
            })}
          </EntryList>
        )}
      </Labelled>
      {play && (
        <Combobox
          aria-label={t`Add an item`}
          options={options}
          value={null}
          onValueChange={add}
          placeholder={t`Add an item`}
          searchPlaceholder={t`Search, or type a name of your own`}
          emptyText={t`Type a name to add your own item`}
          onCreate={(name) => change({ [freeId('own', inventory)]: { name: name.trim(), quantity: 1 } })}
          createLabel={(name) => t`Add “${name}” as your own item`}
        />
      )}
      {play?.isFrozen && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`Equipping and items from the compendium are locked until the missing option is available again.`}
        </Text>
      )}
    </FieldBlock>
  );
}
