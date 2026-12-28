import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import { Button, ButtonVariant, ControlSize } from '@lorewyrm/design-system';

import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { ChoiceExplanation } from '../choices/choice-field.styled';
import { useMeasuredState } from '../measured-state';
import { MissingBonusNotice } from '../missing-bonus-notice';
import { OfferState } from '../offer-state';
import { OptionPicker } from '../option-picker';
import { optionView } from '../option-view';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { OwnedList } from '../owned-list';
import { ownEntries } from '../shop/purchases';
import { useKeptPicks } from '../step-inputs';
import { StepLinks } from '../step-links';
import { toStepOption } from '../to-step-option';
import { useArrangedOptions, withSectionGroups } from '../use-arranged-options';
import { useStepRows } from '../use-step-rows';
import { ChoiceRows } from './choice-rows';
import { PickerFrame } from './select-entry-step.styled';
import { SelectedEntry } from './selected-entry';
import type { StepProps } from './step-props';

export function SelectEntryStep(props: StepProps) {
  const { steps, step, label, state, options, pack, pluginId, sheet, dispatch, openStep } = props;
  const { t } = useLingui();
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
  const picked = ownEntries(character).map(({ id }) => id);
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

  const choices = options.choices ?? [];
  const { rows, entryElsewhere } = useStepRows(props, choices, selected ?? null);
  const [isChanging, setIsChanging] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Later, when what gets the focus still loads.
  const focusWish = useRef<'now' | 'later' | null>(null);
  const showsCard = selected !== undefined && !isChanging;
  const entry = selected ? find(selected) : null;
  const name = entry ? localize(entry.name) : selected;

  useEffect(() => {
    const hasMovedOn = focusWish.current === 'later' && document.activeElement !== document.body;
    if (focusWish.current === null || hasMovedOn) {
      focusWish.current = null;
      return;
    }
    const picker = pickerRef.current;
    const radio =
      picker?.querySelector<HTMLElement>('[aria-checked="true"]') ??
      picker?.querySelector<HTMLElement>('[role="radio"]');
    const target = showsCard ? headingRef.current : radio;
    focusWish.current = target ? null : 'later';
    target?.focus();
  });

  const show = (changing: boolean) => {
    focusWish.current = 'now';
    setIsChanging(changing);
  };
  const select = (entryId: string) => {
    dispatch({ type: 'selectEntry', entryId, replaces: owned });
    show(false);
  };

  return (
    <>
      {showsCard ? (
        <SelectedEntry
          entryId={selected}
          pack={pack}
          pluginId={pluginId}
          headingRef={headingRef}
          showsFeatures={false}
          action={
            <Button type="button" size={ControlSize.Small} aria-label={t`Change ${name}`} onClick={() => show(true)}>
              {t`Change`}
            </Button>
          }
        >
          <StepLinks choices={entryElsewhere} openStep={openStep} />
        </SelectedEntry>
      ) : (
        <PickerFrame ref={pickerRef}>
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
              closesOnPick
              onChange={([entryId]) => entryId && select(entryId)}
            />
          </OfferState>
          {selected && (
            <Button type="button" variant={ButtonVariant.Ghost} size={ControlSize.Small} onClick={() => show(false)}>
              {t`Keep ${name}`}
            </Button>
          )}
        </PickerFrame>
      )}
      {!isChanging && (
        <>
          <MissingBonusNotice
            steps={steps}
            current={step}
            choices={choices}
            character={character}
            pack={pack}
            openStep={openStep}
          />
          <ChoiceRows {...props} rows={rows} />
        </>
      )}
    </>
  );
}
