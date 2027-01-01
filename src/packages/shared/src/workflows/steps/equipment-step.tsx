import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Checkbox, Heading, HeadingSize } from '@lorewyrm/design-system';

import { ruleShortTextOf } from '../../compendium/short-text';
import { choicesOfOfferedStep } from '../../features/offered-choices';
import { PluginText } from '../../links/plugin-text';
import { textParts } from '../../links/text-part';
import { useMeasures } from '../../measures/use-measures';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { ChoiceExplanation } from '../choices/choice-field.styled';
import { equipmentBlocks, startingMoney } from '../equipment-blocks';
import { useMeasuredState } from '../measured-state';
import { OfferState } from '../offer-state';
import { OptionPicker } from '../option-picker';
import { optionView } from '../option-view';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { OwnedList } from '../owned-list';
import { ownEntries } from '../shop/purchases';
import { ShopSection } from '../shop/shop-section';
import { StartingMoneyLines, useSettledMoney } from '../starting-money';
import { useKeptPicks } from '../step-inputs';
import type { StepOption } from '../step-option';
import { useArrangedOptions, withSectionGroups } from '../use-arranged-options';
import { equippedRole } from '../workflow-draft';
import { EquipmentBlockView } from './equipment-block';
import { EquipmentSection } from './equipment-step.styled';
import type { StepProps } from './step-props';

export function EquipmentStep(props: StepProps) {
  const { workflow, step, state, options, areOptionsCurrent, issues, pack, pluginId, sheet, dispatch } = props;
  const { openIssues, finished } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const headingId = useId();
  const find = useFindEntry(pack);
  const { character } = state;
  const choices = choicesOfOfferedStep(workflow, step, options, character, find);
  const offeredKeys = areOptionsCurrent ? new Set(choices.map(({ key }) => key)) : null;
  const offered = useOfferedEntries(pack, step.entries ?? {});
  const offeredIds = offered.items
    .map(({ entry }) => entry.id)
    .filter((id) => !options.entries || options.entries.includes(id));
  const itemIds = [...new Set([...offeredIds, ...ownedIdsOfStep(step.entries, character, find)])];
  const describe = useOptionDescriptions(pluginId, itemIds);
  const offer = useMeasuredState(options.offer);
  const picked = ownEntries(character).map(({ id }) => id);
  const kept = useKeptPicks()(null);
  const arrange = useArrangedOptions(pack);
  const arranged = arrange(
    itemIds.map((id) => {
      const entry = find(id);
      const description = describe(id);
      return {
        id,
        label: entry ? localize(entry.name) : id,
        facts: description?.subtitle,
        group: description?.group,
        description: textParts((entry && ruleShortTextOf(entry, localize, measures.text)) ?? undefined),
        more: entry ? { entryId: id } : undefined,
        entryId: entry ? id : undefined,
      };
    }),
    step.entries?.types,
    find,
  );
  // Without sections of its own this step shows no groups of descriptions.
  const items = withSectionGroups(
    arranged.options
      .map((option) => ({ ...option, group: arranged.groups.size > 0 ? option.group : undefined }))
      .map((option) => optionView(option, { state: offer, picked, kept })),
    arranged.groups,
  );
  const unlisted = offer?.owned?.filter(({ id }) => !itemIds.includes(id)) ?? [];
  const listLabel = t`More equipment`;
  const toggle = (ids: string[]) => {
    const entryId = ids.find((id) => !picked.includes(id)) ?? picked.find((id) => !ids.includes(id));
    if (entryId) {
      dispatch({ type: 'toggleEntry', entryId });
    }
  };
  const equippedOf = ({ id, label: name }: StepOption) => {
    const entry = ownEntries(character).find((candidate) => candidate.id === id);
    return (
      entry && (
        <Checkbox
          label={t`Equipped`}
          aria-label={t`${name}: equipped`}
          checked={entry.as === equippedRole}
          onCheckedChange={() => dispatch({ type: 'toggleEquipped', entryId: id })}
        />
      )
    );
  };

  // The picks change at once, the purse of the shop only with the answer of the plugin.
  const money = useSettledMoney(
    startingMoney(choices, character.choices, options.shop?.budget),
    areOptionsCurrent || !options.shop,
  );

  return (
    <>
      {equipmentBlocks(choices, character.choices).map((block) => (
        <EquipmentBlockView
          key={block.ownerId ?? ''}
          block={block}
          offeredKeys={offeredKeys}
          state={state}
          options={options}
          issues={issues}
          pack={pack}
          pluginId={pluginId}
          sheet={sheet}
          dispatch={dispatch}
        />
      ))}
      <div aria-live="polite">
        <StartingMoneyLines
          money={money ?? startingMoney(choices, character.choices)}
          startLevel={character.startLevel}
          pack={pack}
          find={find}
        />
      </div>
      <ShopSection
        shop={options.shop}
        pack={pack}
        character={character}
        finished={finished}
        issues={openIssues}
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
        <OwnedList owned={unlisted} pack={pack} sheet={sheet} />
        <OfferState status={offered.status} isEmpty={items.length === 0} onRetry={offered.retry}>
          <OptionPicker
            label={listLabel}
            options={items}
            picked={picked}
            count={null}
            pack={pack}
            extra={equippedOf}
            onChange={toggle}
          />
        </OfferState>
      </EquipmentSection>
    </>
  );
}
