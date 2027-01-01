import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Check, PackageOpen, Trash2 } from 'lucide-react';
import { useId } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  FilteredGroups,
  IconButton,
  NumberInput,
  ReorderHandle,
  ReorderList,
  SearchInput,
  Switch,
  Text,
  TextColor,
  TextElement,
  TextSize,
  VisuallyHidden,
} from '@lorewyrm/design-system';
import { itemContentOf, type ItemState, rarityOf } from '@lorewyrm/plugin-api';

import { readEntryDetails } from '../../compendium/entry-details';
import { EntryDetailsTable, filledDetailColumns } from '../../compendium/entry-details-table';
import { EntryRarityBadge, EntryRarityName } from '../../compendium/entry-rarity';
import { useWeightText } from '../../compendium/use-weight-text';
import { useLocale } from '../../i18n/locale-provider';
import { EntryName } from '../../links/entry-name';
import { useMeasures } from '../../measures/use-measures';
import { useSearchDraft } from '../../routing/url-state';
import { boundNumber } from '../bind-value';
import { CraftingGroup } from '../crafting/crafting-group';
import { levelBelow, useSheetFeatures } from '../features/sheet-features-context';
import {
  addEntry,
  addOwnItem,
  changesEquipment,
  equipRow,
  holdEntry,
  type InventoryChanges,
  inventoryPatches,
  type InventoryRow,
  inventoryRows,
  maxQuantity,
  movedUnit,
  removeRow,
  type ReorderUnit,
  setQuantity,
  stateRow,
  unitOf,
} from '../inventory-rows';
import { unpackPatches } from '../inventory-unpack';
import { useInventoryView } from '../inventory-view-context';
import { ItemStateRow } from '../item-state-row';
import { ItemStateList } from '../item-state-row.styled';
import { stateObstacle, statePlaces } from '../item-states';
import { itemName, shownItems, worksOf } from '../sheet-content';
import { FieldBlock } from '../sheet-field.styled';
import { useSheetPlay } from '../sheet-play';
import { HeldEntry } from './held-entry';
import { AddEquipment, AddOwnItem } from './inventory-adding';
import { Adding, EquippedMark, GroupBody, InventoryBody, ItemName, QuantityField } from './inventory-widget.styled';
import { Labelled } from './labelled';
import { type RowFocus, useRowFocus } from './use-row-focus';
import { Unpackable, useUnpacking } from './use-unpacking';
import { missingValue, type WidgetProps } from './widget-props';

const ItemGroup = {
  Equipment: 'equipment' as ItemGroup,
  State: 'state' as ItemGroup,
  Other: 'other' as ItemGroup,
  Crafting: 'crafting' as ItemGroup,
};
type ItemGroup = 'equipment' | 'state' | 'other' | 'crafting';

// Why: a stored item that is not listed by copy keeps its row when it moves, so its handle and the focus go with it.
const keyOf = ({ isByCopy, key, shown }: InventoryRow) => (isByCopy ? key : shown.id);

type FocusOn = (column: RowFocus['column'], move?: RowFocus['move']) => void;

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
  const { currentId, unpackable } = useUnpacking(items, props.find);
  const { rootRef, focusAfterChange } = useRowFocus(
    JSON.stringify(rows.map(({ key, quantity, isEquipped, states }) => [key, quantity, isEquipped, ...states])),
  );
  const lockId = useId();
  const missingId = useId();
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

  const declared = field.itemState;
  const stateText = declared && {
    label: measures.text(localize(declared.label)),
    title: measures.text(localize(declared.title)),
  };
  const offeredBy = ({ shown }: InventoryRow) => shown.states.find(({ id }) => id === declared?.id);
  const marksOf = (row: InventoryRow) => {
    const offered = offeredBy(row);
    return stateText && offered && row.states.has(offered.id) ? [stateText.label] : [];
  };
  const offering = listed.filter(({ row }) => offeredBy(row) !== undefined);
  const stateTitle = stateText?.title;

  const unitsIn = (group: ItemGroup): ReorderUnit[] => {
    const units = listed.filter((one) => one.group === group).map(({ row }) => unitOf(items, row));
    return [...new Map(units.map((unit) => [unit.key, unit])).values()];
  };
  const units: Record<ItemGroup, ReorderUnit[]> = {
    equipment: unitsIn(ItemGroup.Equipment),
    state: [],
    other: unitsIn(ItemGroup.Other),
    crafting: [],
  };
  const isSortable = Boolean(play) && query === '' && Object.values(units).some((group) => group.length > 1);

  const filled = filledDetailColumns(listed.map(({ details }) => details));
  const columns = {
    ...filled,
    sort: isSortable,
    hints: filled.hints || rows.some((row) => marksOf(row).length > 0),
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

  const focusFor =
    (group: ItemGroup, row: InventoryRow, position: number): FocusOn =>
    (column, move) =>
      focusAfterChange({ group, row: keyOf(row), sharedRow: `${row.group}:rest`, position, column, move });

  const copyOf = ({ row: { position }, name }: Listed) => {
    const index = position?.index;
    const total = position?.total;
    return position ? t`${name}, ${index} of ${total}` : name;
  };

  const nameOf = ({ row: { shown }, name }: Listed) => {
    const found = shown.entry && rarityOf(pack, shown.entry);
    const rarity = found && { level: found.level, name: localize(found.name) };
    return (
      <ItemName>
        <EntryRarityName rarity={rarity}>
          {shown.entry ? <EntryName entryId={shown.entry.id}>{name}</EntryName> : name}
        </EntryRarityName>
        <EntryRarityBadge rarity={rarity} />
      </ItemName>
    );
  };

  const handleOf = ({ row, name, group }: Listed, copy: string, unit: ReorderUnit) => {
    const pieces = listed
      .filter((one) => unitOf(items, one.row).key === unit.key)
      .reduce((sum, one) => sum + one.row.quantity, 0);
    const ordered = units[group];
    const position = ordered.findIndex(({ key }) => key === unit.key);
    const count = ordered.length;
    const order = props.character.play?.inventoryOrder;
    const moved = row.isByCopy ? name : copy;
    return count > 1 ? (
      <ReorderHandle
        id={unit.key}
        label={t`Move ${moved}`}
        dragLabel={name}
        dragNote={pieces > 1 ? plural(pieces, { one: '# piece', other: '# pieces' }) : undefined}
        position={position}
        count={count}
        menuLabels={{ top: t`Move to top`, up: t`Move up`, down: t`Move down`, bottom: t`Move to bottom` }}
        announcement={(place) => t`${moved} moved to position ${place} of ${count}`}
        onMove={(to) =>
          play?.change({ inventoryOrder: movedUnit(items, { units: ordered, from: position, to, order }) })
        }
      />
    ) : null;
  };

  const unpackButton = ({ row }: Listed, copy: string, focusOn: FocusOn) => {
    const state = play && unpackable(row.shown.entry);
    if (!play || !state) {
      return null;
    }
    const reason = state === Unpackable.Missing ? `${missingId}-${row.shown.id}-${row.copy}` : undefined;
    return (
      <>
        <Button
          variant={ButtonVariant.Secondary}
          size={ControlSize.Small}
          iconStart={<PackageOpen aria-hidden />}
          aria-label={t`Unpack ${copy}`}
          aria-describedby={play.isFrozen ? lockId : reason}
          disabled={play.isFrozen || state !== Unpackable.Ready}
          onClick={() => {
            focusOn('actions');
            const states = declared && { declared, isLocked: false };
            void play.changeWithUndo({
              title: t`Unpacked ${copy}`,
              ...unpackPatches(props, { items, row, currentId, states }),
            });
          }}
        >
          {t`Unpack`}
        </Button>
        {reason && (
          <Text id={reason} as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
            {t`A part of it is not available to you.`}
          </Text>
        )}
      </>
    );
  };

  const heldEntry = ({ row }: Listed, copy: string, focusOn: FocusOn) => {
    const { shown } = row;
    const content = shown.entry && itemContentOf(pack.itemContents, shown.entry);
    if (!content) {
      return null;
    }
    const held = 'holds' in shown.item ? shown.item.holds : undefined;
    const found = held ? props.find(held) : null;
    const heldName = held ? (found ? measures.text(localize(found.name)) : held) : null;
    const hold = (entryId: string | null) => {
      focusOn('actions');
      const title =
        heldName && entryId === null ? t`${copy} no longer holds ${heldName}` : t`Changed what ${copy} holds`;
      void play?.changeWithUndo({ title, ...inventoryPatches(props, holdEntry(items, shown, entryId)) });
    };
    return (
      <HeldEntry
        pack={pack}
        localize={localize}
        content={content}
        held={held}
        heldName={heldName}
        copy={copy}
        onChange={play ? hold : undefined}
      />
    );
  };

  const rowOf = (one: Listed, position: number, visible: readonly Listed[]) => {
    const { row, group, details } = one;
    const copy = copyOf(one);
    const focusOn = focusFor(group, row, position);
    const lock = { isLocked: play?.isFrozen ?? false };
    const removal = play && removeRow(items, row, lock);
    const unit = unitOf(items, row);
    const isFirstOfUnit = visible.findIndex((other) => unitOf(items, other.row).key === unit.key) === position;

    return {
      key: keyOf(row),
      entryId: row.shown.entry?.id,
      title: one.name,
      unit: unit.key,
      reorderItem: isSortable ? unit.key : undefined,
      sort: isSortable && isFirstOfUnit && handleOf(one, copy, unit),
      details,
      count: row.quantity,
      name: (
        <>
          {nameOf(one)}
          {heldEntry(one, copy, focusOn)}
          {unpackButton(one, copy, focusOn)}
        </>
      ),
      marks: marksOf(row),
      before: equipControl(row, copy, focusOn),
      quantity:
        play && (!row.isByCopy || row.isShared) ? (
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
            const states = declared && { declared, isLocked: play.isFrozen };
            void play.changeWithUndo({ title: t`Removed ${copy}`, ...inventoryPatches(props, removal, states) });
          }}
        />
      ),
    };
  };

  const equipControl = (row: InventoryRow, copy: string, focusOn: FocusOn) => {
    if (play && row.isEquipped !== null) {
      return (
        <label>
          <Switch
            aria-label={t`Equip ${copy}`}
            checked={row.isEquipped}
            disabled={play.isFrozen}
            onCheckedChange={(next) => {
              focusOn('before', next || row.states.size > 0 ? undefined : 'toRest');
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

  const titles: Record<ItemGroup, string> = {
    equipment: t`Equipment`,
    state: stateText?.title ?? '',
    other: t`Other possessions`,
    crafting: t`Crafting`,
  };
  const { crafting } = pack;
  const isShown = (group: ItemGroup) => {
    switch (group) {
      case ItemGroup.State:
        return offering.length > 0;
      case ItemGroup.Crafting:
        return crafting !== undefined && (play !== null || worksOf(props.character.play).length > 0);
      default:
        return play !== null || listed.some((one) => one.group === group);
    }
  };
  const groups = Object.values(ItemGroup).filter(isShown);

  const holders = items.filter(({ states }) => states.some(({ id, isOn }) => id === declared?.id && isOn));
  const places = declared ? statePlaces(declared, props.data.stats) : null;

  const stateLineOf = (one: Listed, position: number, state: ItemState, label: string) => {
    const { row, details } = one;
    const { shown, isShared, quantity } = row;
    const isOn = row.states.has(state.id);
    const entryId = 'entry' in shown.item ? shown.item.entry : null;
    const alike = holders.filter(({ item }) => 'entry' in item && item.entry === entryId).length;
    const obstacle = stateObstacle(
      { isOn, lock: offeredBy(row)?.lock },
      { taken: holders.length, alike },
      state,
      places,
    );
    const copy = copyOf(one);
    const kind = details.kind && measures.text(details.kind);
    const focusOn = focusFor(ItemGroup.State, row, position);

    return (
      <ItemStateRow
        key={row.key}
        rowKey={row.key}
        name={
          <>
            {nameOf(one)}
            {isShared && <Text as={TextElement.Span}>{`×${quantity}`}</Text>}
          </>
        }
        detail={isOn && row.isEquipped === false ? t`${label}, but not equipped` : kind}
        label={label}
        accessibleName={t`${label}: ${copy}`}
        isOn={isOn}
        onToggle={
          play
            ? (next) => {
                const keepsItsRow = next || row.isEquipped || row.states.size > 1;
                focusOn('before', keepsItsRow ? undefined : 'toRest');
                change(stateRow(items, row, state.id, next));
              }
            : undefined
        }
        isDisabled={play?.isFrozen || (!isOn && obstacle !== null)}
        reason={obstacle && (play || isOn) ? measures.text(localize(obstacle)) : null}
        describedBy={play?.isFrozen ? lockId : undefined}
      />
    );
  };

  const stateContent = (state: ItemState, label: string) => {
    const visible = offering.filter(matches);
    return (
      <GroupBody data-group={ItemGroup.State}>
        {visible.length > 0 ? (
          <ItemStateList aria-label={titles.state}>
            {visible.map((one, position) => stateLineOf(one, position, state, label))}
          </ItemStateList>
        ) : (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {t`No item matches the search.`}
          </Text>
        )}
        {state.description && (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {measures.text(localize(state.description))}
          </Text>
        )}
      </GroupBody>
    );
  };

  const counter = () => {
    const taken = holders.length;
    return places === null ? null : (
      <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted} numeric>
        {t`${taken} of ${places}`}
      </Text>
    );
  };

  const groupOf = (group: ItemGroup) => {
    const label = titles[group];
    if (group === ItemGroup.Crafting && crafting) {
      const content = <CraftingGroup {...props} crafting={crafting} query={query} lockId={lockId} />;
      return { id: group, label, content };
    }
    return group === ItemGroup.State && declared && stateText
      ? { id: group, label, action: counter(), content: stateContent(declared, stateText.label) }
      : { id: group, label, content: contentOf(group) };
  };

  const contentOf = (group: ItemGroup) => {
    const visible = listed.filter((one) => one.group === group && matches(one));
    return (
      <GroupBody data-group={group}>
        {visible.length > 0 && (
          <ReorderList>
            <EntryDetailsTable
              label={titles[group]}
              beforeTitle={t({ message: 'Active', context: 'items' })}
              columns={columns}
              rows={visible.map((one, position) => rowOf(one, position, visible))}
            />
          </ReorderList>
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
              groups={groups.map(groupOf)}
              value={filter}
              onValueChange={onFilterChange}
              allLabel={t`All`}
              filterLabel={t`Filter items`}
              headingLevel={levelBelow(level)}
            />
          )}
        </InventoryBody>
      </Labelled>
      {play?.isFrozen && (
        <Text id={lockId} size={TextSize.Small} color={TextColor.Muted}>
          {offering.length > 0
            ? t`Equipping, ${stateTitle} and items from the compendium are locked until the missing option is available again.`
            : t`Equipping and items from the compendium are locked until the missing option is available again.`}
        </Text>
      )}
    </FieldBlock>
  );
}
