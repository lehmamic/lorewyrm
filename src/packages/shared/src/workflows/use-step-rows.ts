import type { CharacterDraft, OpenChoice } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../characters/additions-context';
import { characterEntryIds, traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { useOptionDescriptions } from '../rule-engine/use-option-descriptions';
import { withBonuses } from './bonus-choices';
import { hasScoreCards } from './choices/score-cards';
import { fixedGrants } from './fixed-owned';
import { type StepRows, stepRows } from './step-rows';
import type { StepProps } from './steps/step-props';

// The entries that the sheet shows in a group of its own and that the selected entry brings.
function groupedFrom(
  entryId: string,
  { sheet }: StepProps,
  character: CharacterDraft,
  find: PackFind,
): readonly string[] {
  const grouped = new Set((sheet?.stats.entries ?? []).flatMap(({ id, group }) => (group ? [id] : [])));
  return traceEntries(character, find)
    .filter(({ id, sources }) => grouped.has(id) && sources.some(({ from }) => from === entryId))
    .map(({ id }) => id);
}

export function useStepRows(props: StepProps, choices: readonly OpenChoice[], entryId: string | null): StepRows {
  const { step, state, options, pack, pluginId, offered } = props;
  const { character } = state;
  const find = useFindEntry(pack);
  const isOpen = useRuleEntries()?.find(entryId ?? '')?.isOpen ?? true;
  const described = useOptionDescriptions(pluginId, entryId && isOpen ? [entryId] : []);
  const brought =
    entryId === null || !isOpen ? [] : (described(entryId)?.features ?? groupedFrom(entryId, props, character, find));
  const featureIds = [...(options.gains ?? []), ...brought];
  const localize = useLocalize();
  const findAddition = useFindAddition();
  useLoadRuleEntries([...featureIds, ...characterEntryIds(character, find).filter((id) => id.includes(':'))]);
  const fixed = fixedGrants(character, { find, localize, additionOriginOf: (id) => findAddition(id)?.origin });

  const shown = withBonuses(choices, (targets) => hasScoreCards(pack, targets));
  const hasGains = (options.gains?.length ?? 0) > 0;
  return stepRows({ step, choices: shown, entryId, featureIds, hasGains, offered, fixed, character, find });
}
