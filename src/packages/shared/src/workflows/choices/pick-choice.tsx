import { useLingui } from '@lingui/react/macro';

import { countRange, type OptionGroup } from '@lorewyrm/plugin-api';

import { countOf, leftOf } from '../../features/pick-counts';
import { partsText, textParts } from '../../links/text-part';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { OfferStatus, useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { useRuleEntryImage } from '../../rule-engine/rule-entries/use-rule-entry-image';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useOptionDescriptions } from '../../rule-engine/use-option-descriptions';
import { isShownBelow } from '../fixed-owned';
import { OfferState } from '../offer-state';
import { grantedIds, optionContents } from '../option-contents';
import { OptionPicker } from '../option-picker';
import { optionView } from '../option-view';
import { OwnedList } from '../owned-list';
import { pickAction } from '../pick-action';
import { rollOf } from '../roll-of';
import { useKeptPicks } from '../step-inputs';
import type { OptionData } from '../step-option';
import { toStepOption } from '../to-step-option';
import { useArrangedOptions, withSectionGroups } from '../use-arranged-options';
import type { ChoiceProps, NewPicksLimit } from './choice-props';
import { fixedOptionText } from './fixed-option-text';
import { useAnswersOfPick } from './use-answers-of-pick';

type Offer = {
  options: OptionData[];
  groups: ReadonlyMap<string, OptionGroup>;
  status: OfferStatus;
  retry: () => void;
};

function useOffer({ choice, pack, pluginId, sheet, packages }: ChoiceProps<'pick'>, picked: readonly string[]): Offer {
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
  const arrange = useArrangedOptions(pack);

  if (choice.options) {
    const options = choice.options.map((option) => {
      const label = option.label ? measures.text(localize(option.label)) : option.id;
      const contents = optionContents(option, { pack, find, localize });
      const isNamedByContents = partsText(contents) === label;
      const [entry, ...others] = contents.filter((part) => part.kind === 'entry');
      const entryId = isNamedByContents && others.length === 0 ? entry?.entryId : undefined;
      const own = fixedOptionText(option, entryId ? find(entryId) : undefined, localize, measures.text);
      const isExplained = isNamedByContents ? others.length > 0 : contents.length > 0;
      const goods = packages?.contents(option);
      if (goods) {
        // The contents stand on the card, the own text of the plugin moves behind "more".
        const more = own.more ?? (own.short ? { text: own.short } : undefined);
        return { id: option.id, label, description: partsText(goods) === label ? undefined : goods, more, entryId };
      }
      return {
        id: option.id,
        label,
        description: textParts(own.short) ?? (isExplained ? contents : undefined),
        more: own.more,
        entryId,
      };
    });
    return { options, groups: new Map(), status: OfferStatus.Ready, retry: offered.retry };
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
        more: entry ? { entryId: id } : undefined,
        entryId: entry ? id : undefined,
      };
    });
  const found = new Map(offered.items.map(({ entry }) => [entry.id, entry]));
  const arranged = arrange<OptionData>([...open, ...gone], choice.from?.types, (id) => found.get(id) ?? find(id));
  return { ...arranged, status: offered.status, retry: offered.retry };
}

export function PickChoice(props: ChoiceProps<'pick'>) {
  const { choice, choiceKey, label, selection, state, owned, shownBelow, pack, sheet, newPicks, startsOpen, dispatch } =
    props;
  const { memberKeys = [choiceKey], packages } = props;
  const picked = (choice.options ? selection?.options : selection?.entries) ?? [];
  const { options, groups, status, retry } = useOffer(props, picked);
  const keptOf = useKeptPicks();
  const count = countRange(choice.count);
  const isSingle = count.max === 1;
  const exceedsNewPicks = (id: string, { former, max }: NewPicksLimit) => {
    const next = [...(isSingle ? [] : picked), id];
    return countOf(next, id) > countOf(former, id) && leftOf(next, former).length > max;
  };
  const context = {
    state,
    picked,
    replaces: isSingle ? picked : [],
    kept: memberKeys.flatMap(keptOf),
    fixedOwned: owned,
    canRetake: (id: string) => isSingle && !props.character.additions?.some((addition) => addition.id === id),
    appLimits: newPicks && [
      {
        // Only what no former pick covers is new, also when the same option was picked before
        options: options.map(({ id }) => id).filter((id) => exceedsNewPicks(id, newPicks)),
        max: 0,
        reason: newPicks.reason,
      },
    ],
  };
  const listed = withSectionGroups(
    options.map((option) => optionView(option, context)),
    groups,
  );

  const select = (ids: string[], removed?: number) => dispatch(pickAction(choiceKey, choice, picked, ids, removed));
  const answersOf = useAnswersOfPick(props);

  return (
    <>
      {status !== OfferStatus.Loading && (
        <OwnedList
          owned={owned.filter((one) => !isShownBelow(one, shownBelow) && !listed.some(({ id }) => id === one.id))}
          pack={pack}
          sheet={sheet}
        />
      )}
      <OfferState status={status} isEmpty={listed.length === 0} onRetry={retry}>
        <OptionPicker
          label={label}
          options={listed}
          picked={picked}
          count={count}
          pack={pack}
          optional={choice.optional}
          lockedPicks={props.lockedPicks}
          startsOpen={startsOpen}
          extra={packages && (({ id }) => packages.nested(id))}
          isWide={packages && (({ id }) => Boolean(packages.nested(id)))}
          answersOf={answersOf}
          onChange={select}
        />
      </OfferState>
    </>
  );
}
