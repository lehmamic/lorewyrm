import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Checkbox, Heading, HeadingSize } from '@lorewyrm/design-system';

import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { ChoiceList } from '../choice-list';
import { EntryDetailsButton } from '../entry-details-button';
import { OfferState } from '../offer-state';
import { OptionRow } from '../option-row.styled';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { SearchableList } from '../searchable-list';
import { hasEntryDetails } from '../to-step-option';
import { equippedRole } from '../workflow-draft';
import { EquipmentList, EquipmentRow, EquipmentSection } from './equipment-step.styled';
import type { StepProps } from './step-props';

export function EquipmentStep({ step, state, options, issues, pack, pluginId, sheet, dispatch }: StepProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const headingId = useId();
  const find = useFindEntry(pack);
  const { character } = state;
  const choices = options.choices ?? [];
  const offered = useOfferedEntries(pack, step.entries ?? {});
  const isDetailed = new Set(offered.items.filter(hasEntryDetails).map(({ entry }) => entry.id));
  const offeredIds = offered.items
    .map(({ entry }) => entry.id)
    .filter((id) => !options.entries || options.entries.includes(id));
  const itemIds = [...new Set([...offeredIds, ...ownedIdsOfStep(step.entries, character, find)])];
  const describe = useOptionDescriptions(pluginId, itemIds);
  const items = itemIds.map((id) => {
    const entry = find(id);
    return { id, label: entry ? localize(entry.name) : id, description: describe(id)?.subtitle };
  });
  const listLabel = t`More equipment`;

  return (
    <>
      <ChoiceList
        choices={choices}
        issues={issues}
        character={character}
        pack={pack}
        pluginId={pluginId}
        sheet={sheet}
        dispatch={dispatch}
      />
      <EquipmentSection aria-labelledby={headingId}>
        <Heading level={3} size={HeadingSize.Small} id={headingId}>
          {listLabel}
        </Heading>
        <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
          <SearchableList items={items} label={listLabel}>
            {(found) => (
              <EquipmentList aria-label={listLabel}>
                {found.map(({ id, label: name, description }) => {
                  const entry = character.entries.find((candidate) => candidate.id === id);
                  return (
                    <EquipmentRow key={id}>
                      <OptionRow>
                        <Checkbox
                          label={name}
                          description={description}
                          checked={entry !== undefined}
                          onCheckedChange={() => dispatch({ type: 'toggleEntry', entryId: id })}
                        />
                        {isDetailed.has(id) && <EntryDetailsButton entryId={id} name={name} />}
                      </OptionRow>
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
        </OfferState>
      </EquipmentSection>
    </>
  );
}
