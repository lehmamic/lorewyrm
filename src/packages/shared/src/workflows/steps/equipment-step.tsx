import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Checkbox, Heading, HeadingSize } from '@dm-tool/design-system';

import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { ChoiceList } from '../choice-list';
import { EntryDetailsButton } from '../entry-details-button';
import { OfferState } from '../offer-state';
import { OptionRow } from '../option-row.styled';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { SearchableList } from '../searchable-list';
import { equippedRole } from '../workflow-draft';
import { EquipmentList, EquipmentRow, EquipmentSection } from './equipment-step.styled';
import type { StepProps } from './step-props';

export function EquipmentStep({ step, state, options, issues, pack, dispatch }: StepProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const headingId = useId();
  const find = useFindEntry(pack);
  const { character } = state;
  const choices = options.choices ?? [];
  const offered = useOfferedEntries(pack, step.entries ?? {});
  const isDetailed = new Set(offered.items.filter((item) => item.isInCompendium).map(({ entry }) => entry.id));
  const offeredIds = offered.items
    .map(({ entry }) => entry.id)
    .filter((id) => !options.entries || options.entries.includes(id));
  const items = [...new Set([...offeredIds, ...ownedIdsOfStep(step.entries, character, find)])].map((id) => {
    const entry = find(id);
    return { id, label: entry ? localize(entry.name) : id };
  });
  const listLabel = t`More equipment`;

  return (
    <>
      <ChoiceList choices={choices} issues={issues} character={character} pack={pack} dispatch={dispatch} />
      <EquipmentSection aria-labelledby={headingId}>
        <Heading level={3} size={HeadingSize.Small} id={headingId}>
          {listLabel}
        </Heading>
        <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
          <SearchableList items={items} label={listLabel}>
            {(found) => (
              <EquipmentList aria-label={listLabel}>
                {found.map(({ id, label: name }) => {
                  const entry = character.entries.find((candidate) => candidate.id === id);
                  return (
                    <EquipmentRow key={id}>
                      <OptionRow>
                        <Checkbox
                          label={name}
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
