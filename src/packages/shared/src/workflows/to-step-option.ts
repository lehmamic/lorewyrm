import type { OptionDescription } from '@lorewyrm/plugin-api';

import type { RuleEntry } from '../rule-engine/rule-entries/rule-entry';
import type { Localize } from '../rule-engine/use-localize';
import type { StepOption } from './step-option';

export function hasEntryDetails({ entry, isInCompendium }: RuleEntry): boolean {
  return isInCompendium || entry.description !== undefined;
}

export function toStepOption(
  found: RuleEntry,
  description: OptionDescription | undefined,
  image: string | undefined,
  localize: Localize,
): StepOption {
  return {
    id: found.entry.id,
    label: localize(found.entry.name),
    description: description?.subtitle,
    group: description?.group,
    image,
    hasDetails: hasEntryDetails(found),
  };
}
