import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { type ChosenEntry, type ChosenList, chosenPicks, ownerOfKey } from '../../features/chosen-lists';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { useChoiceChanges } from '../choice-changes-context';

// The text of the rule plugin for a chosen entry, only when every book behind it is known to be open.
export function usePickText(
  list: ChosenList,
  choices: CharacterDraft['choices'],
): (pick: ChosenEntry) => string | null {
  const { states } = useChoiceChanges();
  const measures = useMeasures();
  const ruleEntries = useRuleEntries();
  const textOf = ({ id, key }: ChosenEntry) => states[key]?.options?.[id]?.description;
  const sourcesOf = ({ id, key }: ChosenEntry) =>
    [id, ownerOfKey(key), list.featureId].filter((source): source is string => source !== null);
  useLoadRuleEntries(chosenPicks(list, choices).entries.filter(textOf).flatMap(sourcesOf));

  const isReadable = (id: string) =>
    !ruleEntries || (ruleEntries.isLoaded(id) && ruleEntries.find(id)?.isOpen === true);
  return (pick) => {
    const text = textOf(pick);
    return text && sourcesOf(pick).every(isReadable) ? measures.text(text) : null;
  };
}
