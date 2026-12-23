import { useLingui } from '@lingui/react/macro';

import { Button, ButtonVariant, Checkbox, ControlSize } from '@lorewyrm/design-system';
import { type ChoiceOption, countRange, type FindEntry } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { OfferStatus, useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { type Localize, useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { EntryDetailsButton } from '../entry-details-button';
import { FixedOptions } from '../fixed-options';
import { nestedChoiceKeys } from '../nested-choice-keys';
import { OfferState } from '../offer-state';
import { OptionBonus } from '../option-bonus';
import { OptionCards } from '../option-cards';
import { OptionGroups } from '../option-groups';
import { OptionRow } from '../option-row.styled';
import { rollOf } from '../roll-of';
import { SearchableList } from '../searchable-list';
import type { StepOption } from '../step-option';
import { toStepOption } from '../to-step-option';
import { useFixedOptions } from '../use-fixed-options';
import { ChoiceActions, ChoiceHint } from './choice-field.styled';
import type { ChoiceProps } from './choice-props';

function grantedIds(options: readonly ChoiceOption[]): string[] {
  return options.flatMap(({ grants = [] }) => grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : [])));
}

function budgetTargets(options: readonly ChoiceOption[]): string[] {
  return options
    .flatMap(({ grants = [] }) => grants)
    .flatMap((grant) =>
      grant.type === 'choice' && grant.choice.type === 'budget' ? grant.choice.items.map(({ target }) => target) : [],
    );
}

function contentsOf({ grants = [] }: ChoiceOption, find: FindEntry, localize: Localize): string {
  return grants
    .flatMap((grant) => {
      if (grant.type === 'currency') {
        return [`${grant.amount} ${grant.currency.toUpperCase()}`];
      }
      const entry = grant.type === 'entry' ? find(grant.entry) : null;
      if (!entry || grant.type !== 'entry') {
        return [];
      }
      const quantity = grant.quantity ?? 1;
      return [quantity > 1 ? `${localize(entry.name)} ×${quantity}` : localize(entry.name)];
    })
    .join(', ');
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
      const contents = contentsOf(option, find, localize);
      return {
        id: option.id,
        label,
        description: contents === label ? undefined : contents || undefined,
        hasDetails: false,
      };
    });
    return { options, status: OfferStatus.Ready, retry: offered.retry };
  }
  const open = offered.items.map((found) => ({
    ...toStepOption(found, describe(found.entry.id), imageOf(found.image), localize),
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
        description: isLocked ? t`No longer open here` : undefined,
        hasDetails: false,
      };
    });
  return { options: [...open, ...gone], status: offered.status, retry: offered.retry };
}

export function PickChoice(props: ChoiceProps<'pick'>) {
  const { t } = useLingui();
  const { choice, choiceKey, label, selection, dispatch } = props;
  const picked = (choice.options ? selection?.options : selection?.entries) ?? [];
  const { options, status, retry } = useOffer(props, picked);
  const fixed = useFixedOptions(props);
  const { min, max } = countRange(choice.count);
  const count = picked.length;
  const listed = options.filter(({ id }) => picked.includes(id) || !fixed.some((option) => option.id === id));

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
        <OfferState status={status} isEmpty={options.length === 0} onRetry={retry}>
          <OptionCards label={label} options={options} value={picked[0]} onSelect={(id) => select([id])} />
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

  return (
    <>
      <ChoiceHint aria-live="polite">
        {min === max ? t`${count} of ${max} chosen` : t`${count} chosen, ${min} to ${max} possible`}
      </ChoiceHint>
      <FixedOptions options={fixed} />
      <OfferState status={status} isEmpty={options.length === 0} onRetry={retry}>
        <SearchableList items={listed} label={label}>
          {(found) => (
            <OptionGroups options={found} label={label} picked={picked}>
              {(option) => {
                const isPicked = picked.includes(option.id);
                return (
                  <OptionRow>
                    <Checkbox
                      label={option.label}
                      description={option.description}
                      checked={isPicked}
                      disabled={!isPicked && count >= max}
                      onCheckedChange={() =>
                        select(isPicked ? picked.filter((id) => id !== option.id) : [...picked, option.id])
                      }
                    />
                    <OptionBonus option={option} />
                    {option.hasDetails && <EntryDetailsButton entryId={option.id} name={option.label} />}
                  </OptionRow>
                );
              }}
            </OptionGroups>
          )}
        </SearchableList>
      </OfferState>
    </>
  );
}
