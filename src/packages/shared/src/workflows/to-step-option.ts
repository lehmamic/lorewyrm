import type { OptionDescription } from '@lorewyrm/plugin-api';

import { ruleShortTextOf } from '../compendium/short-text';
import { termListParts, textParts } from '../links/text-part';
import type { Measures } from '../measures/use-measures';
import type { RuleEntry } from '../rule-engine/rule-entries/rule-entry';
import type { Localize } from '../rule-engine/use-localize';
import type { StepOption } from './step-option';

export function toStepOption(
  found: RuleEntry,
  description: OptionDescription | null,
  image: string | undefined,
  localize: Localize,
  convert: Measures['text'],
): StepOption {
  // Why: null means that the plugin has not answered yet, and its subtitle would replace the short text.
  const shortText = description && !description.subtitle ? ruleShortTextOf(found.entry, localize, convert) : null;
  return {
    id: found.entry.id,
    label: localize(found.entry.name),
    description: termListParts(description?.subtitle) ?? textParts(shortText ?? undefined),
    group: description?.group,
    image,
    entryId: found.entry.id,
  };
}
