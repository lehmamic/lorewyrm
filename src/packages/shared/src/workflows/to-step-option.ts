import type { OptionDescription } from '@lorewyrm/plugin-api';

import { ruleShortTextOf } from '../compendium/short-text';
import { textParts } from '../links/text-part';
import type { Measures } from '../measures/use-measures';
import type { RuleEntry } from '../rule-engine/rule-entries/rule-entry';
import type { Localize } from '../rule-engine/use-localize';
import type { OptionData } from './step-option';

export function toStepOption(
  found: RuleEntry,
  description: OptionDescription | null,
  image: string | undefined,
  localize: Localize,
  convert: Measures['text'],
): OptionData {
  const { entry } = found;
  return {
    id: entry.id,
    label: localize(entry.name),
    facts: description?.subtitle,
    description: textParts(ruleShortTextOf(entry, localize, convert) ?? undefined),
    more: { entryId: entry.id },
    group: description?.group,
    image,
    entryId: entry.id,
  };
}
