import type { CharacterDraft, Choice, FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { signed } from '../../character-sheet/signed';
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

export function entryName(id: string, find: FindEntry, localize: Localize): string {
  const entry = find(id);
  return entry ? localize(entry.name) : id;
}

function optionText(choice: PickedChoice, id: string, { find, localize, measures }: SelectionContext): string {
  const option = choice.options?.find((candidate) => candidate.id === id);
  if (!option) {
    return id;
  }
  const label = option.label ? measures.text(localize(option.label)) : id;
  const contents = optionContents(option, find, localize);
  return contents && contents !== label ? `${label}: ${contents}` : label;
}

export function selectionText(choice: Choice, key: string, context: SelectionContext): string {
  const { character, pack, find, localize, measures } = context;
  const selection = character.choices[key];
  if (!selection) {
    return '';
  }
  const valuesText = (values: Record<string, number>, format: (value: number) => string = String) =>
    Object.entries(values)
      .map(([target, value]) => {
        const shown = measures.labelled({ label: valueLabel(pack, target, localize), value: format(value) });
        return `${shown.label} ${shown.value}`;
      })
      .join(', ');

  switch (choice.type) {
    case 'pick':
      return [
        ...(selection.options ?? []).map((id) => optionText(choice, id, context)),
        ...(selection.entries ?? []).map((id) => entryName(id, find, localize)),
      ].join(', ');
    case 'assign':
      return valuesText(selection.assign ?? {}, choice.mode === 'set' ? String : signed);
    case 'roll':
      return valuesText(selection.assign ?? {}) || (selection.rolls ?? []).join(', ');
    case 'table': {
      const id = selection.options?.[0];
      const label = choice.rows.find(({ result }) => result.id === id)?.result.label;
      return label ? measures.text(localize(label)) : (id ?? '');
    }
    case 'budget':
      return selection.spend
        ? valuesText(
            Object.fromEntries(choice.items.map(({ target, min }) => [target, character.values[target] ?? min])),
          )
        : '';
  }
}
