import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';

import { Button, ButtonVariant, Combobox, Input } from '@lorewyrm/design-system';
import { entrySectionKey, hasEntryOrder } from '@lorewyrm/plugin-api';

import { useEntryFactsLine } from '../../compendium/use-entry-facts-line';
import { useSectionLabel } from '../../compendium/use-section-label';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useSheetPlay } from '../sheet-play';
import { OwnItemForm } from './inventory-widget.styled';
import type { WidgetProps } from './widget-props';

type AddEquipmentProps = Pick<WidgetProps, 'field' | 'pack' | 'localize'> & { onAdd: (entryId: string) => void };

export function AddEquipment({ field, pack, localize, onAdd }: AddEquipmentProps) {
  const { t } = useLingui();
  const isFrozen = Boolean(useSheetPlay()?.isFrozen);
  const { sections } = useOfferedEntries(pack, isFrozen ? undefined : field.from);
  const sectionLabel = useSectionLabel(pack.entryTypes);
  const factsOf = useEntryFactsLine();
  const options = sections.flatMap((section) => {
    const group = sectionLabel(section) ?? undefined;
    return section.items.map(({ entry }) => ({
      value: entry.id,
      label: localize(entry.name),
      description: factsOf(entry, pack.entryViews) ?? undefined,
      group,
      groupId: entrySectionKey(section),
      keywords: group ? [group] : undefined,
    }));
  });

  return (
    <Combobox
      aria-label={t`Add an item`}
      options={options}
      isDescriptionBelow
      keepsOrder={hasEntryOrder(pack.entryViews, field.from?.types)}
      value={null}
      onValueChange={onAdd}
      disabled={isFrozen}
      placeholder={t`Add an item`}
      searchPlaceholder={t`Search items`}
      emptyText={t`No item found`}
    />
  );
}

export function AddOwnItem({ onAdd }: { onAdd: (name: string) => void }) {
  const { t } = useLingui();
  const [name, setName] = useState('');
  const isBlank = name.trim() === '';

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!isBlank) {
      onAdd(name);
      setName('');
    }
  };

  return (
    <OwnItemForm onSubmit={add}>
      <Input
        aria-label={t`Name of your own item`}
        placeholder={t`Name of your own item`}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" variant={ButtonVariant.Secondary} aria-label={t`Add your own item`} disabled={isBlank}>
        {t`Add`}
      </Button>
    </OwnItemForm>
  );
}
