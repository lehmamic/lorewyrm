import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { ChoiceList } from '../choice-list';
import { OfferState } from '../offer-state';
import { OptionCards } from '../option-cards';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { toStepOption } from '../to-step-option';
import { SelectedEntry } from './selected-entry';
import type { StepProps } from './step-props';

export function SelectEntryStep({ step, label, state, options, issues, ...context }: StepProps) {
  const { pack, pluginId, sheet, dispatch } = context;
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const imageOf = useRuleEntryImage();
  const { character } = state;
  const offered = useOfferedEntries(pack, step.entries ?? {});
  const owned = ownedIdsOfStep(step.entries, character, find);
  const [selected] = owned;
  const open = offered.items.filter(({ entry }) => !options.entries || options.entries.includes(entry.id));
  const describe = useOptionDescriptions(
    pluginId,
    open.map(({ entry }) => entry.id),
  );
  const items = open.map((found) => toStepOption(found, describe(found.entry.id), imageOf(found.image), localize));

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
      {selected && <SelectedEntry entryId={selected} pack={pack} pluginId={pluginId} />}
      <ChoiceList
        choices={options.choices ?? []}
        issues={issues}
        character={character}
        pack={pack}
        pluginId={pluginId}
        sheet={sheet}
        dispatch={dispatch}
      />
    </>
  );
}
