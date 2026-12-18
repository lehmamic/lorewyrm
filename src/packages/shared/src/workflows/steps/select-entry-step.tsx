import { useLingui } from '@lingui/react/macro';

import { ChoiceCard, ChoiceCardGroup, Text } from '@dm-tool/design-system';

import { useLocalize } from '../../rule-engine/use-localize';
import { SearchableList } from '../searchable-list';
import { offeredEntries, ownedIdsOfStep } from '../workflow-entries';
import type { StepProps } from './step-props';

export function SelectEntryStep({ step, label, state, options, pack, dispatch }: StepProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const owned = ownedIdsOfStep(pack, step.entries, state.character);
  const items = offeredEntries(pack, step.entries, options.entries).map((entry) => ({
    id: entry.id,
    label: localize(entry.name),
    description: entry.description && localize(entry.description),
  }));

  if (items.length === 0) {
    return <Text>{t`There is nothing to choose here.`}</Text>;
  }
  return (
    <SearchableList items={items} label={label}>
      {(found) => (
        <ChoiceCardGroup
          aria-label={label}
          value={owned[0] ?? ''}
          onValueChange={(entryId) => dispatch({ type: 'selectEntry', entryId, replaces: owned })}
        >
          {found.map((item) => (
            <ChoiceCard key={item.id} value={item.id} title={item.label} description={item.description} />
          ))}
        </ChoiceCardGroup>
      )}
    </SearchableList>
  );
}
