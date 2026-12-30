import { pickKey, pickWithin, splitPickKey } from '@lorewyrm/plugin-api';

import { choicesOfOption, placeOfPick } from '../../features/repeated-picks';
import { joinParts, type TextPart } from '../../links/text-part';
import { useMeasures } from '../../measures/use-measures';
import { traceEntries } from '../../rule-engine/character-entries';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { selectionParts } from '../summary/selection-text';
import type { ChoiceProps } from './choice-props';

// With the same option picked twice only its answers say which of the two is which.
export function useAnswersOfPick(props: ChoiceProps<'pick'>): (index: number) => TextPart[] {
  const { choiceKey, choice, character, pack, memberKeys = [choiceKey], offered, states } = props;
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);

  return (index) => {
    const { choices } = character;
    const place = placeOfPick(memberKeys, choices, index);
    if (!place) {
      return [];
    }
    const number = pickWithin(splitPickKey(place.key).pick, place.pick);
    const around = { choice, choices, traced: traceEntries(character, find), offered, states };
    return joinParts(
      choicesOfOption(place, around)
        .map((open) =>
          selectionParts(open.choice, pickKey(open.key, number), { character, pack, find, localize, measures }),
        )
        .filter((parts) => parts.length > 0),
    );
  };
}
