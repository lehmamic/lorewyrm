import { matchesFilter, traceEntries } from '@lorewyrm/plugin-api';

import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import type { ChoiceProps } from './choices/choice-props';
import { rollOf } from './roll-of';
import type { StepOption } from './step-option';

export function useFixedOptions({ choice, character, pack, sheet }: ChoiceProps<'pick'>): StepOption[] {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const { types, tags, anyTags } = choice.from ?? {};

  if (choice.options || !types) {
    return [];
  }
  return traceEntries(character, find).flatMap(({ id, entry, sources }) => {
    if (!entry || !matchesFilter(entry, { types, tags, anyTags })) {
      return [];
    }
    const granted = sources.find(
      ({ from, role }) => from.includes(':') && !from.includes('#') && role === choice.grantAs,
    );
    const origin = granted && find(granted.root);
    return origin
      ? [
          {
            id,
            label: localize(entry.name),
            description: localize(origin.name),
            hasDetails: false,
            roll: rollOf(sheet, id),
          },
        ]
      : [];
  });
}
