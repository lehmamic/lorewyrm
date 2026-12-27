import type { ChoiceOption, Entry } from '@lorewyrm/plugin-api';

import { optionTextOf, ruleShortTextOf } from '../../compendium/short-text';
import type { Measures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';

type FixedOption = Pick<ChoiceOption, 'summary' | 'description'>;

// The entry is the one the option stands for, it explains an option without a text of its own.
export function fixedOptionText(
  option: FixedOption,
  entry: Entry | null | undefined,
  localize: Localize,
  convert: Measures['text'],
) {
  const own = optionTextOf(option, localize, convert);
  const short = own ?? ((entry && ruleShortTextOf(entry, localize, convert)) || undefined);
  const whole = option.description && convert(localize(option.description));
  const more = whole && whole !== own ? { text: whole } : entry ? { entryId: entry.id } : undefined;
  return { short, more };
}
