import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { ChoiceList } from '../choice-list';
import { ChoiceExplanation } from '../choices/choice-field.styled';
import { useMeasuredState } from '../measured-state';
import { MissingBonusNotice } from '../missing-bonus-notice';
import { OfferState } from '../offer-state';
import { OptionPicker } from '../option-picker';
import { optionView } from '../option-view';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { OwnedList } from '../owned-list';
import { useKeptPicks } from '../step-inputs';
import { toStepOption } from '../to-step-option';
import { useArrangedOptions, withSectionGroups } from '../use-arranged-options';
import { SelectedEntry } from './selected-entry';
import type { StepProps } from './step-props';

export function SelectEntryStep({ steps, step, label, state, options, issues, openStep, ...context }: StepProps) {
  const { pack, pluginId, sheet, dispatch } = context;
  const localize = useLocalize();
  const measures = useMeasures();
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
  const offer = useMeasuredState(options.offer);
  const picked = character.entries.map(({ id }) => id);
  const kept = useKeptPicks()(null);
  const arrange = useArrangedOptions(pack);
  const arranged = arrange(
    open.map((found) => toStepOption(found, describe(found.entry.id), imageOf(found.image), localize, measures.text)),
    step.entries?.types,
    find,
  );
  // Without sections of its own this step shows no groups of descriptions.
  const items = withSectionGroups(
    arranged.options
      .map((option) => ({ ...option, group: arranged.groups.size > 0 ? option.group : undefined }))
      .map((option) => optionView(option, { state: offer, picked, replaces: owned, kept })),
    arranged.groups,
  );
  const unlisted = offer?.owned?.filter(({ id }) => !items.some((item) => item.id === id)) ?? [];

  return (
    <>
      {offer?.description && (
        <ChoiceExplanation>
          <PluginText>{offer.description}</PluginText>
        </ChoiceExplanation>
      )}
      <OwnedList owned={unlisted} pack={pack} sheet={sheet} />
      <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
        <OptionPicker
          label={label}
          options={items}
          picked={selected ? [selected] : []}
          count={{ min: 1, max: 1 }}
          pack={pack}
          onChange={([entryId]) => entryId && dispatch({ type: 'selectEntry', entryId, replaces: owned })}
        />
      </OfferState>
      {selected && <SelectedEntry entryId={selected} pack={pack} pluginId={pluginId} />}
      <MissingBonusNotice
        steps={steps}
        current={step}
        choices={options.choices ?? []}
        character={character}
        pack={pack}
        openStep={openStep}
      />
      <ChoiceList
        choices={options.choices ?? []}
        states={options.states}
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
