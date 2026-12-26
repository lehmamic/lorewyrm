import { useLingui } from '@lingui/react/macro';

import { SlotGrid, Text } from '@lorewyrm/design-system';
import { type CharacterEntry, sum } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import { bindValue } from '../bind-value';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

function slotItems(owner: CharacterEntry, slotId: string, { character, find, localize }: WidgetProps) {
  return [...character.entries, ...(owner.children ?? [])]
    .filter((owned) => owned.slot === slotId)
    .map((owned) => {
      const entry = find(owned.id);
      const quantity = owned.quantity ?? 1;
      const name = entry ? localize(entry.name) : owned.id;
      return {
        id: owned.id,
        name: (
          <span>
            <EntryName entryId={owned.id}>{name}</EntryName>
            {quantity > 1 && ` ×${quantity}`}
          </span>
        ),
        size: (entry?.capacity?.size ?? 1) * quantity * (owned.rating ?? 1),
      };
    });
}

export function SlotGridWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { field, label, source, character, find, localize } = props;
  const bound = bindValue(field.bind, source);
  const slots = character.entries.flatMap((owned) => {
    const entry = find(owned.id);
    if (bound?.kind !== 'entries' || entry?.type !== bound.type) {
      return [];
    }
    return (entry.capacity?.slots ?? []).map((slot) => {
      const items = slotItems(owned, slot.id, props);
      const used = sum(items.map((item) => item.size));
      const size = slot.size;
      return {
        id: `${owned.id}-${slot.id}`,
        label: slot.label ? localize(slot.label) : localize(entry.name),
        size,
        items,
        usageLabel: t`${used} of ${size}`,
      };
    });
  });

  return slots.length > 0 ? (
    <SlotGrid label={label} slots={slots} />
  ) : (
    <Labelled label={label}>
      <Text>{missingValue}</Text>
    </Labelled>
  );
}
