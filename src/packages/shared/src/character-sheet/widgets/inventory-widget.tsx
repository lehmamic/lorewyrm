import { useLingui } from '@lingui/react/macro';
import { Check, Trash2 } from 'lucide-react';

import {
  ControlSize,
  FilteredGroups,
  IconButton,
  NumberInput,
  SearchInput,
  Switch,
  Text,
  TextColor,
  TextSize,
  VisuallyHidden,
} from '@lorewyrm/design-system';
import { rarityOf } from '@lorewyrm/plugin-api';

import { readEntryDetails } from '../../compendium/entry-details';
import { EntryDetailsTable, filledDetailColumns } from '../../compendium/entry-details-table';
import { EntryRarityBadge, EntryRarityName } from '../../compendium/entry-rarity';
import { useWeightText } from '../../compendium/use-weight-text';
import { useLocale } from '../../i18n/locale-provider';
import { EntryName } from '../../links/entry-name';
import { useMeasures } from '../../measures/use-measures';
import { useSearchDraft } from '../../routing/url-state';
import { boundNumber } from '../bind-value';
import { useSheetFeatures } from '../features/sheet-features-context';
import {
  addEntry,
  addOwnItem,
  changesEquipment,
  equipRow,
  type InventoryChanges,
  inventoryPatches,
  type InventoryRow,
  inventoryRows,
  maxQuantity,
  removeRow,
  setQuantity,
} from '../inventory-rows';
import { useInventoryView } from '../inventory-view-context';
import { itemName, shownItems } from '../sheet-content';
import { FieldBlock } from '../sheet-field.styled';
import { useSheetPlay } from '../sheet-play';
import { AddEquipment, AddOwnItem } from './inventory-adding';
import { Adding, EquippedMark, GroupBody, InventoryBody, ItemName, QuantityField } from './inventory-widget.styled';
import { Labelled } from './labelled';
import { type RowFocus, useRowFocus } from './use-row-focus';
import { missingValue, type WidgetProps } from './widget-props';

const ItemGroup = {
  Equipment: 'equipment' as ItemGroup,
  Other: 'other' as ItemGroup,
};
type ItemGroup = 'equipment' | 'other';

export function InventoryWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const weightText = useWeightText();
  const play = useSheetPlay();
  const { level } = useSheetFeatures();
  const { search, onSearchChange, filter, onFilterChange } = useInventoryView();
  const [draft, setDraft] = useSearchDraft(search, onSearchChange);
  const { field, label, pack, localize, source } = props;
  const items = shownItems(props);
  const rows = inventoryRows(items);
  const { rootRef, focusAfterChange } = useRowFocus(
    JSON.stringify(rows.map(({ key, quantity, isEquipped }) => [key, quantity, isEquipped])),
  );
  const change = (changes: InventoryChanges) => play?.change(inventoryPatches(props, changes).patch);
  const add = (changes: InventoryChanges) => {
    setDraft('');
    change(changes);
  };

  const listed = rows.map((row) => ({
    row,
    group: 'entry' in row.shown.item ? ItemGroup.Equipment : ItemGroup.Other,
    name: itemName(row.shown, localize),
    details: readEntryDetails(row.shown.entry, pack.entryViews, localize),
  }));
  type Listed = (typeof listed)[number];

  const query = search.trim().toLocaleLowerCase(locale);
  const matches = ({ name, details }: Listed) =>
    [name, details.kind ? measures.text(details.kind) : ''].some((text) =>
      text.toLocaleLowerCase(locale).includes(query),
    );

  const columns = {
    ...filledDetailColumns(listed.map(({ details }) => details)),
    before: rows.some(({ isEquipped }) => (play ? isEquipped !== null : isEquipped === true)),
    actions: Boolean(play),
  };

  const weighed = listed.flatMap(({ row, details: { weight } }) =>
    weight ? [{ label: weight.label, amount: weight.amount * row.quantity }] : [],
  );
  const [first] = weighed;
  const hasOneUnit = first && weighed.every((one) => one.label === first.label);
  const carried = () => {
    if (!hasOneUnit) {
      return null;
    }
    const total = weightText({ label: first.label, amount: weighed.reduce((sum, one) => sum + one.amount, 0) });
    const max = boundNumber(field.max, source);
    const capacity = max === null ? null : weightText({ label: first.label, amount: max });
    return capacity === null ? t`Carried weight: ${total}` : t`Carried weight: ${total} of ${capacity}`;
  };
  const carriedText = carried();

  const rowOf = ({ row, group, name, details }: Listed, position: number) => {
    const { shown, position: among } = row;
    const found = shown.entry && rarityOf(pack, shown.entry);
    const rarity = found && { level: found.level, name: localize(found.name) };
    const index = among?.index;
    const total = among?.total;
    const copy = among ? t`${name}, ${index} of ${total}` : name;
    const focusOn = (column: RowFocus['column'], move?: RowFocus['move']) =>
      focusAfterChange({
        group,
        row: row.key,
        sharedRow: `${row.group}:rest`,
        position,
        column,
        move,
      });

    const lock = { isLocked: play?.isFrozen ?? false };
    const removal = play && removeRow(items, row, lock);

    return {
      key: row.key,
      details,
      count: row.quantity,
      name: (
        <ItemName>
          <EntryRarityName rarity={rarity}>
            {shown.entry ? <EntryName entryId={shown.entry.id}>{name}</EntryName> : name}
          </EntryRarityName>
          <EntryRarityBadge rarity={rarity} />
        </ItemName>
      ),
      before: equipControl(row, copy, focusOn),
      quantity:
        play && (row.isEquipped === null || row.isShared) ? (
          <QuantityField>
            <NumberInput
              aria-label={t`Quantity of ${copy}`}
              size={ControlSize.Small}
              value={row.quantity}
              min={1}
              max={maxQuantity}
              onValueChange={(next) => {
                const changes = next === null ? {} : setQuantity(items, row, Math.round(next), lock);
                if (Object.keys(changes).length > 0) {
                  focusOn('before');
                  change(changes);
                }
              }}
              decrementLabel={t`One ${copy} less`}
              incrementLabel={t`One ${copy} more`}
            />
          </QuantityField>
        ) : (
          String(row.quantity)
        ),
      actions: removal && (
        <IconButton
          label={t`Remove ${copy}`}
          icon={<Trash2 aria-hidden />}
          disabled={play.isFrozen && changesEquipment(removal)}
          onClick={() => {
            focusOn('actions', 'always');
            play.changeWithUndo({ title: t`Removed ${copy}`, ...inventoryPatches(props, removal) });
          }}
        />
      ),
    };
  };

  const equipControl = (
    row: InventoryRow,
    copy: string,
    focusOn: (column: RowFocus['column'], move?: RowFocus['move']) => void,
  ) => {
    if (play && row.isEquipped !== null) {
      return (
        <label>
          <Switch
            aria-label={t`Equip ${copy}`}
            checked={row.isEquipped}
            disabled={play.isFrozen}
            onCheckedChange={(next) => {
              focusOn('before', next ? undefined : 'toRest');
              change(equipRow(items, row, next));
            }}
          />
        </label>
      );
    }
    return (
      row.isEquipped && (
        <EquippedMark>
          <Check aria-hidden />
          <VisuallyHidden>{t`Equipped`}</VisuallyHidden>
        </EquippedMark>
      )
    );
  };

  const titles: Record<ItemGroup, string> = { equipment: t`Equipment`, other: t`Other possessions` };
  const groups = Object.values(ItemGroup).filter((group) => play || listed.some((one) => one.group === group));

  const contentOf = (group: ItemGroup) => {
    const visible = listed.filter((one) => one.group === group && matches(one));
    return (
      <GroupBody data-group={group}>
        {visible.length > 0 && (
          <EntryDetailsTable
            label={titles[group]}
            beforeTitle={t({ message: 'Active', context: 'items' })}
            columns={columns}
            rows={visible.map(rowOf)}
          />
        )}
        {visible.length === 0 && (query !== '' || filter === group) && (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {query === '' ? t`Nothing here yet.` : t`No item matches the search.`}
          </Text>
        )}
        {play && (
          <Adding data-adding>
            {group === ItemGroup.Equipment ? (
              <AddEquipment
                field={field}
                pack={pack}
                localize={localize}
                onAdd={(entryId) => add(addEntry(items, entryId))}
              />
            ) : (
              <AddOwnItem onAdd={(name) => add(addOwnItem(items, name))} />
            )}
          </Adding>
        )}
      </GroupBody>
    );
  };

  return (
    <FieldBlock>
      <Labelled label={label}>
        <InventoryBody ref={rootRef}>
          {carriedText && <Text size={TextSize.Small}>{carriedText}</Text>}
          {(items.length > 0 || search !== '') && (
            <SearchInput
              aria-label={t`Search items`}
              placeholder={t`Search items`}
              clearLabel={t`Clear the search`}
              value={draft}
              onValueChange={setDraft}
            />
          )}
          {groups.length === 0 ? (
            <Text>{missingValue}</Text>
          ) : (
            <FilteredGroups
              groups={groups.map((group) => ({ id: group, label: titles[group], content: contentOf(group) }))}
              value={filter}
              onValueChange={onFilterChange}
              allLabel={t`All`}
              filterLabel={t`Filter items`}
              headingLevel={level === 5 ? 6 : ((level + 1) as 3 | 4 | 5)}
            />
          )}
        </InventoryBody>
      </Labelled>
      {play?.isFrozen && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`Equipping and items from the compendium are locked until the missing option is available again.`}
        </Text>
      )}
    </FieldBlock>
  );
}
