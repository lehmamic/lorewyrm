import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';

import { Button, ButtonVariant, Combobox, Input } from '@lorewyrm/design-system';

import { useSheetPlay } from '../sheet-play';
import { OwnItemForm } from './inventory-widget.styled';
import { useEntryOptions } from './use-entry-options';
import type { WidgetProps } from './widget-props';

type AddEquipmentProps = Pick<WidgetProps, 'field' | 'pack' | 'localize'> & { onAdd: (entryId: string) => void };

export function AddEquipment({ field, pack, localize, onAdd }: AddEquipmentProps) {
  const { t } = useLingui();
  const isFrozen = Boolean(useSheetPlay()?.isFrozen);
  const { options, keepsOrder } = useEntryOptions(pack, isFrozen ? undefined : field.from, localize);

  return (
    <Combobox
      aria-label={t`Add an item`}
      options={options}
      isDescriptionBelow
      keepsOrder={keepsOrder}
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
