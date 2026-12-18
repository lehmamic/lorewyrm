import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { ChoiceList } from '../choice-list';
import { OfferState } from '../offer-state';
import { OptionCards } from '../option-cards';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { SelectedEntry } from './selected-entry';
import type { StepProps } from './step-props';

export function SelectEntryStep({ step, label, state, options, issues, pack, dispatch }: StepProps) {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const { character } = state;
  const offered = useOfferedEntries(pack, step.entries ?? {});
  const owned = ownedIdsOfStep(step.entries, character, find);
  const [selected] = owned;
  const items = offered.items
    .filter(({ entry }) => !options.entries || options.entries.includes(entry.id))
    .map(({ entry, isInCompendium }) => ({
      id: entry.id,
      label: localize(entry.name),
      hasDetails: isInCompendium,
    }));

  return (
    <>
      <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
        <OptionCards
          label={label}
          options={items}
          value={selected}
          onSelect={(entryId) => dispatch({ type: 'selectEntry', entryId, replaces: owned })}
        />
      </OfferState>
      {selected && <SelectedEntry entryId={selected} pack={pack} />}
      <ChoiceList
        choices={options.choices ?? []}
        issues={issues}
        character={character}
        pack={pack}
        dispatch={dispatch}
      />
    </>
  );
}
