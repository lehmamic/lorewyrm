import type { CharacterDraft, FindEntry, PluginPack, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import type { Measures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { fixedOwned } from '../fixed-owned';
import { grantedIds } from '../option-contents';
import { originOfChoice } from '../origin-of-choice';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { choicesOfStep, type StepOptionsState } from '../use-step-options';
import { entryName, selectionText } from './selection-text';
import type { OptionsByStep } from './use-options-by-step';

export type SummaryLine = { id: string; label: string; text: string };

export type SummaryContext = {
  workflow: Workflow;
  character: CharacterDraft;
  pack: PluginPack;
  find: FindEntry;
  localize: Localize;
  measures: Measures;
  additionOriginOf: (entryId: string) => string | undefined;
};

export function shownChoices(step: WorkflowStep, { options, hasFailed }: StepOptionsState, context: SummaryContext) {
  const { workflow, character, find } = context;
  if (step.kind !== 'choices') {
    return options.choices ?? [];
  }
  return hasFailed && !step.choices ? [] : choicesOfStep(workflow, step, options, character, find);
}

export function choiceLines(step: WorkflowStep, options: StepOptionsState, context: SummaryContext): SummaryLine[] {
  const { find, localize } = context;
  const lines = shownChoices(step, options, context).flatMap(({ key, choice }) => {
    const text = selectionText(choice, key, context);
    return text ? [{ id: key, label: choice.label ? localize(choice.label) : choice.id, text }] : [];
  });
  return lines.map((line) => {
    const isAmbiguous = lines.filter(({ label }) => label === line.label).length > 1;
    const origin = isAmbiguous ? originOfChoice(line.id, find) : null;
    return origin ? { ...line, label: `${line.label} (${localize(origin.name)})` } : line;
  });
}

export function alreadyOwned(step: WorkflowStep, options: StepOptionsState, context: SummaryContext): string {
  const { character, find, localize, measures, additionOriginOf } = context;
  const { states, offer } = options.options;
  const owned = [
    ...shownChoices(step, options, context).flatMap(
      ({ key, choice }) => states?.[key]?.owned ?? fixedOwned(choice, character, find, localize, additionOriginOf),
    ),
    ...(offer?.owned ?? []),
  ];
  return [...new Set(owned.map(({ label, origin }) => measures.text(`${label} (${origin})`)))].join(', ');
}

export function valueLines(step: WorkflowStep, { character, pack, localize, measures }: SummaryContext): SummaryLine[] {
  return (step.values ?? []).flatMap((key) => {
    const value = character.values[key];
    if (value === undefined) {
      return [];
    }
    const shown = measures.labelled({ label: valueLabel(pack, key, localize), value: String(value) });
    return [{ id: key, label: shown.label, text: shown.value }];
  });
}

export function fieldLines(step: WorkflowStep, { character, localize, measures }: SummaryContext): SummaryLine[] {
  const details = (character.data?.details ?? {}) as Record<string, unknown>;
  return (step.fields ?? []).flatMap((field) => {
    const value = details[field.id];
    if (typeof value !== 'string' || !value.trim()) {
      return [];
    }
    const option = field.options?.find(({ id }) => id === value);
    return [
      { id: field.id, label: localize(field.label), text: option ? measures.text(localize(option.label)) : value },
    ];
  });
}

export function ownedNames(step: WorkflowStep, { character, find, localize }: SummaryContext): string {
  return ownedIdsOfStep(step.entries, character, find)
    .map((id) => entryName(id, find, localize))
    .join(', ');
}

export function summaryEntryIds(
  steps: readonly WorkflowStep[],
  optionsByStep: OptionsByStep,
  context: SummaryContext,
): string[] {
  const { character } = context;
  const ids = steps.flatMap((step) => {
    const options = optionsByStep[step.id]!;
    const chosen = shownChoices(step, options, context).flatMap(({ key, choice }) => {
      const { options: picked = [], entries = [] } = character.choices[key] ?? {};
      const pickedOptions =
        choice.type === 'pick' ? (choice.options ?? []).filter(({ id }) => picked.includes(id)) : [];
      return [...entries, ...grantedIds(pickedOptions)];
    });
    return [...(options.options.gains ?? []), ...chosen];
  });
  return [...new Set([...character.entries.map(({ id }) => id), ...ids])];
}
