import type { CharacterDraft, Choice, FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
import { entryPart, joinParts, partsText, type TextPart, textPart, textParts } from '../../links/text-part';
import type { Measures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { optionContents } from '../option-contents';

type PickedChoice = Extract<Choice, { type: 'pick' }>;

type SelectionContext = {
  character: CharacterDraft;
  pack: PluginPack;
  find: FindEntry;
  localize: Localize;
  measures: Measures;
};

function optionParts(choice: PickedChoice, id: string, context: SelectionContext): TextPart[] {
  const { localize, measures } = context;
  const option = choice.options?.find((candidate) => candidate.id === id);
  if (!option) {
    return [textPart(id)];
  }
  const label = option.label ? measures.text(localize(option.label)) : id;
  const contents = optionContents(option, context);
  if (partsText(contents) === label) {
    return contents;
  }
  return contents.length > 0 ? [textPart(`${label}: `), ...contents] : [textPart(label)];
}

export function selectionParts(choice: Choice, key: string, context: SelectionContext): TextPart[] {
  const { character, pack, find, localize, measures } = context;
  const selection = character.choices[key];
  if (!selection) {
    return [];
  }
  const valuesText = (values: Record<string, number>, format: (value: number) => string = String) =>
    Object.entries(values)
      .map(([target, value]) => {
        const shown = measures.labelled({ label: valueLabel(pack, target, localize), value: format(value) });
        return `${shown.label} ${shown.value}`;
      })
      .join(', ');

  if (choice.type === 'pick') {
    return joinParts([
      ...(selection.options ?? []).map((id) => optionParts(choice, id, context)),
      ...(selection.entries ?? []).map((id) => [entryPart(id, find, localize)]),
    ]);
  }

  if (choice.type === 'table') {
    const id = selection.options?.[0];
    if (id === undefined) {
      return [];
    }
    const label = choice.rows.find(({ result }) => result.id === id)?.result.label;
    const text = label ? measures.text(localize(label)) : id;
    return [find(id) ? { kind: 'entry', entryId: id, text } : textPart(text)];
  }

  const plainText = (): string => {
    switch (choice.type) {
      case 'assign':
        return valuesText(selection.assign ?? {}, choice.mode === 'set' ? String : signed);
      case 'roll':
        return valuesText(selection.assign ?? {}) || (selection.rolls ?? []).join(', ');
      case 'budget':
        return selection.spend
          ? valuesText(
              Object.fromEntries(choice.items.map(({ target, min }) => [target, character.values[target] ?? min])),
            )
          : '';
    }
  };

  return textParts(plainText()) ?? [];
}
