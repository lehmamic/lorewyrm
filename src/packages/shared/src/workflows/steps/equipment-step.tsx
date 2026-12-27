import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Checkbox, Heading, HeadingSize } from '@lorewyrm/design-system';

import { PluginText } from '../../links/plugin-text';
import { termListParts } from '../../links/text-part';
import { TextParts } from '../../links/text-parts';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { ChoiceList } from '../choice-list';
import { ChoiceExplanation } from '../choices/choice-field.styled';
import { EntryDetailsButton } from '../entry-details-button';
import { useMeasuredState } from '../measured-state';
import { OfferState } from '../offer-state';
import { OptionName } from '../option-cards';
import { OptionGroups } from '../option-groups';
import { OptionRow } from '../option-row.styled';
import { optionView, withoutOwned } from '../option-view';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { OwnedList } from '../owned-list';
import { SearchableList } from '../searchable-list';
import { useKeptPicks } from '../step-inputs';
import { useOptionConfirmation } from '../use-option-confirmation';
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
  const offeredIds = offered.items
    .map(({ entry }) => entry.id)
    .filter((id) => !options.entries || options.entries.includes(id));
  const itemIds = [...new Set([...offeredIds, ...ownedIdsOfStep(step.entries, character, find)])];
  const describe = useOptionDescriptions(pluginId, itemIds);
  const offer = useMeasuredState(options.offer);
  const { ask, wrap } = useOptionConfirmation();
  const picked = character.entries.map(({ id }) => id);
  const kept = useKeptPicks()(null);
  const items = withoutOwned(
    itemIds.map((id) => {
      const entry = find(id);
      return {
        id,
        label: entry ? localize(entry.name) : id,
        description: termListParts(describe(id)?.subtitle),
        entryId: entry ? id : undefined,
      };
    }),
    offer?.owned ?? [],
    picked,
  ).map((item) => optionView(item, { state: offer, picked, kept }));
  const listLabel = t`More equipment`;

  return (
    <>
      <ChoiceList
        choices={choices}
        states={options.states}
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
        {offer?.description && (
          <ChoiceExplanation>
            <PluginText>{offer.description}</PluginText>
          </ChoiceExplanation>
        )}
        <OwnedList owned={offer?.owned ?? []} pack={pack} sheet={sheet} />
        <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
          {wrap(
            <SearchableList items={items} label={listLabel}>
              {(found) => (
                <OptionGroups options={found} label={listLabel} picked={picked}>
                  {(shown) => (
                    <EquipmentList aria-label={listLabel}>
                      {shown.map(({ id, entryId, label: name, description, lockedReason, confirm }) => {
                        const entry = character.entries.find((candidate) => candidate.id === id);
                        const toggle = () => dispatch({ type: 'toggleEntry', entryId: id });
                        return (
                          <EquipmentRow key={id}>
                            <OptionRow>
                              <Checkbox
                                label={<OptionName option={{ entryId, label: name }} />}
                                description={description && <TextParts parts={description} self={entryId} />}
                                lockedReason={lockedReason}
                                checked={entry !== undefined}
                                onCheckedChange={() => (entry ? toggle() : ask(confirm, toggle))}
                              />
                              {entryId && <EntryDetailsButton entryId={entryId} name={name} />}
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
                </OptionGroups>
              )}
            </SearchableList>,
          )}
        </OfferState>
      </EquipmentSection>
    </>
  );
}
