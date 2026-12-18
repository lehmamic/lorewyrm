import { useLingui } from '@lingui/react/macro';

import { Checkbox, Text } from '@dm-tool/design-system';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { SearchableList } from '../searchable-list';
import { equippedRole } from '../workflow-draft';
import { offeredEntries, ownedIdsOfStep } from '../workflow-entries';
import { EquipmentList, EquipmentRow } from './equipment-step.styled';
import type { StepProps } from './step-props';

export function EquipmentStep({ step, label, state, options, pack, dispatch }: StepProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const owned = ownedIdsOfStep(pack, step.entries, state.character);
  const offered = offeredEntries(pack, step.entries, options.entries).map((entry) => entry.id);
  const items = [...new Set([...offered, ...owned])].map((id) => {
    const entry = find(id);
    return { id, label: entry ? localize(entry.name) : id };
  });

  if (items.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  return (
    <SearchableList items={items} label={label}>
      {(found) => (
        <EquipmentList aria-label={label}>
          {found.map(({ id, label: name }) => {
            const entry = state.character.entries.find((candidate) => candidate.id === id);
            return (
              <EquipmentRow key={id}>
                <Checkbox
                  label={name}
                  checked={entry !== undefined}
                  onCheckedChange={() => dispatch({ type: 'toggleEntry', entryId: id })}
                />
                {entry && (
                  <Checkbox
                    label={t`Equipped`}
                    aria-label={t`${name}: equipped`}
                    checked={entry.as === equippedRole}
                    onCheckedChange={() => dispatch({ type: 'toggleEquipped', entryId: id })}
                  />
                )}
              </EquipmentRow>
            );
          })}
        </EquipmentList>
      )}
    </SearchableList>
  );
}
