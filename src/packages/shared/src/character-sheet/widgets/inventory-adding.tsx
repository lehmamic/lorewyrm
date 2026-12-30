import { useLingui } from '@lingui/react/macro';
import { type FormEvent, memo, useCallback, useEffect, useRef, useState } from 'react';

import { Button, ButtonVariant, Combobox, Input, Spinner } from '@lorewyrm/design-system';

import { OfferStatus } from '../../rule-engine/rule-entries/use-offered-entries';
import { useSheetPlay } from '../sheet-play';
import { OwnItemForm } from './inventory-widget.styled';
import { useEntryOptions } from './use-entry-options';
import type { WidgetProps } from './widget-props';

type AddEquipmentProps = Pick<WidgetProps, 'field' | 'pack' | 'localize'> & { onAdd: (entryId: string) => void };

export function AddEquipment({ onAdd, ...props }: AddEquipmentProps) {
  const newest = useRef(onAdd);
  useEffect(() => {
    newest.current = onAdd;
  }, [onAdd]);
  const add = useCallback((entryId: string) => newest.current(entryId), []);

  return <EquipmentField {...props} onAdd={add} />;
}

// Why: the sheet renders often, and the open field lists more than a thousand items.
const EquipmentField = memo(function EquipmentField({ field, pack, localize, onAdd }: AddEquipmentProps) {
  const { t } = useLingui();
  const isFrozen = Boolean(useSheetPlay()?.isFrozen);
  const [wasOpened, setWasOpened] = useState(false);
  // Why: the items are most of a rule system, too much to load for each open sheet.
  const offered = useEntryOptions(pack, wasOpened ? field.from : undefined, localize);

  return (
    <Combobox
      aria-label={t`Add an item`}
      options={offered.options}
      isDescriptionBelow
      keepsOrder={offered.keepsOrder}
      value={null}
      onValueChange={onAdd}
      onOpenChange={(isOpen) => isOpen && setWasOpened(true)}
      disabled={isFrozen}
      placeholder={t`Add an item`}
      searchPlaceholder={t`Search items`}
      emptyText={offered.status === OfferStatus.Loading ? <Spinner label={t`Loading`} /> : t`No item found`}
    />
  );
});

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
