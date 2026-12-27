import { useLingui } from '@lingui/react/macro';

import { Button, ButtonVariant, Checkbox, ControlSize } from '@lorewyrm/design-system';
import { type ChoiceOption, countRange } from '@lorewyrm/plugin-api';

import { optionTextOf } from '../../compendium/short-text';
import { partsText, textParts } from '../../links/text-part';
import { TextParts } from '../../links/text-parts';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { OfferStatus, useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { EntryDetailsButton } from '../entry-details-button';
import { nestedChoiceKeys } from '../nested-choice-keys';
import { OfferState } from '../offer-state';
import { OptionBonus } from '../option-bonus';
import { OptionCards, OptionName } from '../option-cards';
import { grantedIds, optionContents } from '../option-contents';
import { OptionGroups } from '../option-groups';
import { OptionRow } from '../option-row.styled';
import { optionView, withoutOwned } from '../option-view';
import { rollOf } from '../roll-of';
import { SearchableList } from '../searchable-list';
import { useKeptPicks } from '../step-inputs';
import type { StepOption } from '../step-option';
import { toStepOption } from '../to-step-option';
import { useOptionConfirmation } from '../use-option-confirmation';
import { ChoiceActions, ChoiceColumns, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';

function budgetTargets(options: readonly ChoiceOption[]): string[] {
  return options
    .flatMap(({ grants = [] }) => grants)
    .flatMap((grant) =>
      grant.type === 'choice' && grant.choice.type === 'budget' ? grant.choice.items.map(({ target }) => target) : [],
    );
}

type Offer = { options: StepOption[]; status: OfferStatus; retry: () => void };

function useOffer({ choice, pack, pluginId, sheet }: ChoiceProps<'pick'>, picked: readonly string[]): Offer {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const entries = useRuleEntries();
  const imageOf = useRuleEntryImage();
  const offered = useOfferedEntries(pack, choice.options ? undefined : (choice.from ?? {}));
  const describe = useOptionDescriptions(
    pluginId,
    offered.items.map(({ entry }) => entry.id),
  );
  useLoadRuleEntries(grantedIds(choice.options ?? []));

  if (choice.options) {
    const options = choice.options.map((option) => {
      const label = option.label ? measures.text(localize(option.label)) : option.id;
      const contents = optionContents(option, find, localize);
      const own = optionTextOf(option, localize, measures.text);
      const isNamedByContents = partsText(contents) === label;
      const [entry, ...others] = contents.filter((part) => part.kind === 'entry');
      const entryId = isNamedByContents && others.length === 0 ? entry?.entryId : undefined;
      const isExplained = isNamedByContents ? others.length > 0 : contents.length > 0;
      return {
        id: option.id,
        label,
        description: textParts(own) ?? (isExplained ? contents : undefined),
        entryId,
      };
    });
    return { options, status: OfferStatus.Ready, retry: offered.retry };
  }
  const open = offered.items.map((found) => ({
    ...toStepOption(found, describe(found.entry.id), imageOf(found.image), localize, measures.text),
    roll: rollOf(sheet, found.entry.id),
  }));
  const gone = picked
    .filter((id) => !open.some((option) => option.id === id))
    .map((id) => {
      const entry = find(id);
      const isLocked = entries?.find(id)?.isOpen === false;
      return {
        id,
        label: entry ? localize(entry.name) : id,
        description: isLocked ? textParts(t`No longer open here`) : undefined,
        entryId: entry ? id : undefined,
      };
    });
  return { options: [...open, ...gone], status: offered.status, retry: offered.retry };
}

export function PickChoice(props: ChoiceProps<'pick'>) {
  const { t } = useLingui();
  const { choice, choiceKey, label, selection, state, owned, newPicks, memberKeys = [choiceKey], dispatch } = props;
  const picked = (choice.options ? selection?.options : selection?.entries) ?? [];
  const { options, status, retry } = useOffer(props, picked);
  const { ask, wrap } = useOptionConfirmation();
  const keptOf = useKeptPicks();
  const { min, max } = countRange(choice.count);
  const count = picked.length;
  const limits = newPicks && [
    ...(state?.limits ?? []),
    {
      options: options.map(({ id }) => id).filter((id) => !newPicks.former.includes(id)),
      max: newPicks.max,
      reason: newPicks.reason,
    },
  ];
  const context = {
    state: limits ? { ...state, limits } : state,
    picked,
    replaces: max === 1 ? picked : [],
    kept: memberKeys.flatMap(keptOf),
  };
  const isAdded = ({ id }: { id: string }) => props.character.additions?.some((addition) => addition.id === id);
  const hidden = max === 1 ? (state?.owned ?? owned.filter(isAdded)) : owned;
  const listed = withoutOwned(options, hidden, picked).map((option) =>
    optionView(max === 1 ? { ...option, group: undefined } : option, context),
  );

  const select = (ids: string[]) =>
    dispatch({
      type: 'choose',
      key: choiceKey,
      selection: ids.length === 0 ? null : choice.options ? { options: ids } : { entries: ids },
      drops: nestedChoiceKeys(choiceKey, choice.options ?? [], ids),
      resets: budgetTargets((choice.options ?? []).filter(({ id }) => ids.includes(id) && !picked.includes(id))),
    });

  if (max === 1) {
    return (
      <>
        <OfferState status={status} isEmpty={listed.length === 0} onRetry={retry}>
          <OptionCards label={label} options={listed} value={picked[0]} onSelect={(id) => select([id])} />
        </OfferState>
        {count > 0 && (min === 0 || choice.optional) && (
          <ChoiceActions>
            <Button variant={ButtonVariant.Ghost} size={ControlSize.Small} onClick={() => select([])}>
              {t`Clear the selection`}
            </Button>
          </ChoiceActions>
        )}
      </>
    );
  }

  return wrap(
    <>
      <ChoiceHint aria-live="polite">
        {min === max ? t`${count} of ${max} chosen` : t`${count} chosen, ${min} to ${max} possible`}
      </ChoiceHint>
      <OfferState status={status} isEmpty={listed.length === 0} onRetry={retry}>
        <SearchableList items={listed} label={label}>
          {(found) => (
            <OptionGroups options={found} label={label} picked={picked}>
              {(shown) => (
                <ChoiceColumns>
                  {shown.map((option) => {
                    const isPicked = picked.includes(option.id);
                    return (
                      <OptionRow key={option.id}>
                        <Checkbox
                          label={<OptionName option={option} />}
                          description={
                            option.description && <TextParts parts={option.description} self={option.entryId} />
                          }
                          lockedReason={option.lockedReason}
                          checked={isPicked}
                          disabled={!isPicked && !option.lockedReason && count >= max}
                          onCheckedChange={() =>
                            isPicked
                              ? select(picked.filter((id) => id !== option.id))
                              : ask(option.confirm, () => select([...picked, option.id]))
                          }
                        />
                        <OptionBonus option={option} />
                        {option.entryId && <EntryDetailsButton entryId={option.entryId} name={option.label} />}
                      </OptionRow>
                    );
                  })}
                </ChoiceColumns>
              )}
            </OptionGroups>
          )}
        </SearchableList>
      </OfferState>
    </>,
  );
}
