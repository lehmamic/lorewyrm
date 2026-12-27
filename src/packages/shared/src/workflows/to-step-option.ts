import type { OptionDescription } from '@lorewyrm/plugin-api';

import { ruleShortTextOf } from '../compendium/short-text';
import { textParts } from '../links/text-part';
import type { Measures } from '../measures/use-measures';
import type { RuleEntry } from '../rule-engine/rule-entries/rule-entry';
import type { Localize } from '../rule-engine/use-localize';
import type { StepOption } from './step-option';

export function toStepOption(
  found: RuleEntry,
  description: OptionDescription | undefined,
  image: string | undefined,
  localize: Localize,
  convert: Measures['text'],
): StepOption {
  return {
    id: found.entry.id,
    label: localize(found.entry.name),
    description: textParts(description?.subtitle || (ruleShortTextOf(found.entry, localize, convert) ?? undefined)),
    group: description?.group,
    image,
    entryId: found.entry.id,
  };
}
