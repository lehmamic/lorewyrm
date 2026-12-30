import {
  type CharacterDraft,
  choiceKey,
  type ChoiceOption,
  type FindEntry,
  type Grant,
  type PluginPack,
  splitPickKey,
} from '@lorewyrm/plugin-api';

import { entryPart, joinParts, type TextPart, textPart } from '../links/text-part';
import type { Measures } from '../measures/use-measures';
import type { Localize } from '../rule-engine/use-localize';
import { grantParts } from './option-contents';

type PackageContext = {
  ownerKey: string;
  isPicked: boolean;
  // Null until the plugin has answered for this character.
  offeredKeys: ReadonlySet<string> | null;
  character: CharacterDraft;
  pack: PluginPack;
  find: FindEntry;
  localize: Localize;
  measures: Measures;
  asChosenElsewhere: (label: string) => string;
};

// A choice inside a package shows its label, then what was picked for it.
function choiceParts({ choice }: Extract<Grant, { type: 'choice' }>, context: PackageContext): TextPart[] {
  const { ownerKey, isPicked, offeredKeys, character, find, localize, measures } = context;
  const key = choiceKey(ownerKey.slice(0, ownerKey.lastIndexOf('#')), choice.id, splitPickKey(ownerKey).pick);
  const label = choice.label ? measures.text(localize(choice.label)) : choice.id;
  if (!isPicked) {
    return [textPart(label)];
  }
  const { entries = [], options = [] } = character.choices[key] ?? {};
  const picked = [
    ...entries.map((id) => [entryPart(id, find, localize)]),
    ...options.map((id) => {
      const option = choice.type === 'pick' ? choice.options?.find((one) => one.id === id) : undefined;
      return [textPart(option?.label ? measures.text(localize(option.label)) : id)];
    }),
  ];
  if (picked.length > 0) {
    return joinParts(picked);
  }
  // The plugin does not offer a choice that another one answers, whether that one is made is unknown here.
  return [textPart(offeredKeys && !offeredKeys.has(key) ? context.asChosenElsewhere(label) : label)];
}

export function packageContents({ grants = [] }: ChoiceOption, context: PackageContext): TextPart[] | undefined {
  if (!grants.some(({ type }) => type === 'entry' || type === 'choice')) {
    return undefined;
  }
  const parts = grants.map((grant) =>
    grant.type === 'choice' ? choiceParts(grant, context) : grantParts(grant, context),
  );
  return joinParts(parts.filter((part) => part.length > 0));
}
