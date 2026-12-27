import type { ChoiceOption } from '@lorewyrm/plugin-api';

import { optionTextOf } from '../../compendium/short-text';
import type { Measures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';

type FixedOption = Pick<ChoiceOption, 'summary' | 'description'>;

export function fixedOptionText(option: FixedOption, localize: Localize, convert: Measures['text']) {
  const short = optionTextOf(option, localize, convert);
  const whole = option.description && convert(localize(option.description));
  return { short, more: whole && whole !== short ? { text: whole } : undefined };
}
