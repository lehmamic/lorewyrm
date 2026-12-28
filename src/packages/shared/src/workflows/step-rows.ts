import type { CharacterDraft, ChoiceSelection, FindEntry, WorkflowStep } from '@lorewyrm/plugin-api';

import { featureOf } from '../features/chosen-lists';
import type { OfferedChoice } from '../features/offered-choices';
import { askedChoices, type ShownChoice } from './bonus-choices';

export type StepRow = {
  // The entry of the feature, or the key of a choice without a feature.
  id: string;
  featureId: string | null;
  choices: readonly ShownChoice[];
  // Choices of the feature that another step asks.
  elsewhere: readonly OfferedChoice[];
};

export type StepRows = {
  rows: StepRow[];
  loose: ShownChoice[];
  // Whether a choice without a row is the first of the step.
  startsLoose: boolean;
  entryElsewhere: OfferedChoice[];
};

type StepContent = {
  step: WorkflowStep;
  choices: readonly ShownChoice[];
  entryId: string | null;
  featureIds: readonly string[];
  offered: readonly OfferedChoice[];
  character: CharacterDraft;
  find: FindEntry;
};

function picks(selection: ChoiceSelection | undefined, entryId: string, find: FindEntry): boolean {
  return (selection?.entries ?? []).some((id) => (find(id)?.id ?? id) === entryId);
}

export function stepRows({ step, choices, entryId, featureIds, offered, character, find }: StepContent): StepRows {
  const canonical = (id: string) => find(id)?.id ?? id;
  const asked = new Set(askedChoices(choices).map(({ key }) => key));
  const known = [...offered, ...choices.map((open) => ({ ...open, step }))];
  const elsewhere = offered.filter((open) => open.step.id !== step.id && !asked.has(open.key));
  const elsewhereOf = (featureId: string) => elsewhere.filter((open) => featureOf(open, known, find) === featureId);
  const direct = new Set(character.entries.map(({ id }) => canonical(id)));
  const rowOf = (featureId: string, own: readonly ShownChoice[]): StepRow => ({
    id: featureId,
    featureId,
    choices: own,
    elsewhere: elsewhereOf(featureId),
  });

  const ofFeature = new Map<string, ShownChoice[]>();
  const before: StepRow[] = [];
  const after: StepRow[] = [];
  const loose: ShownChoice[] = [];
  for (const open of choices) {
    const featureId = featureOf({ ...open, step }, known, find);
    if (featureId !== null && !direct.has(featureId)) {
      ofFeature.set(featureId, [...(ofFeature.get(featureId) ?? []), open]);
    } else if (step.kind !== 'select-entry') {
      loose.push(open);
    } else {
      const group = entryId !== null && featureId === canonical(entryId) ? before : after;
      group.push({ id: open.key, featureId: null, choices: [open], elsewhere: [] });
    }
  }

  const listed = [...new Set(featureIds.map(canonical))];
  const rows = [...before, ...listed.map((id) => rowOf(id, ofFeature.get(id) ?? [])), ...after];
  const pending = [...ofFeature.keys()].filter((id) => !listed.includes(id));
  const below = new Map<StepRow, StepRow>();
  const pickerOf = (featureId: string) =>
    rows.find((row) =>
      [...row.choices, ...row.elsewhere].some(({ key }) => picks(character.choices[key], featureId, find)),
    );
  let next = pending.findIndex(pickerOf);
  while (next >= 0) {
    const [featureId] = pending.splice(next, 1);
    const picker = pickerOf(featureId!)!;
    const row = rowOf(featureId!, ofFeature.get(featureId!)!);
    rows.splice(rows.indexOf(below.get(picker) ?? picker) + 1, 0, row);
    below.set(picker, row);
    next = pending.findIndex(pickerOf);
  }
  rows.push(...pending.map((id) => rowOf(id, ofFeature.get(id)!)));

  return {
    rows,
    loose,
    startsLoose: loose.length > 0 && loose[0] === choices[0],
    entryElsewhere: entryId === null ? [] : elsewhereOf(canonical(entryId)),
  };
}
