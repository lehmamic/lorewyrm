import type { CharacterDraft, Choice, ChoiceSelection, FindEntry, WorkflowStep } from '@lorewyrm/plugin-api';

import { featureOf } from '../features/chosen-lists';
import type { OfferedChoice } from '../features/offered-choices';
import { askedChoices, type ShownChoice, withJoinedLists } from './bonus-choices';
import type { FixedGrant } from './fixed-owned';

export type StepRow = {
  // The entry of the feature, or the key of a choice without a feature.
  id: string;
  featureId: string | null;
  // Of an entry the character has itself, whose rule stands where it was chosen.
  isSource?: boolean;
  choices: readonly ShownChoice[];
  // Choices of the feature that another step asks.
  elsewhere: readonly OfferedChoice[];
  // Fixed entries of the feature that another step lists.
  grants?: readonly StepGrant[];
};

export type StepGrant = { step: WorkflowStep; name: string };

export type StepRows = {
  rows: StepRow[];
  loose: ShownChoice[];
  startsLoose: boolean;
  entryElsewhere: OfferedChoice[];
  // Fixed entries that stand below the rows of a step of choices.
  below: FixedGrant[];
};

type StepContent = {
  step: WorkflowStep;
  choices: readonly ShownChoice[];
  entryId: string | null;
  featureIds: readonly string[];
  hasGains?: boolean;
  offered: readonly OfferedChoice[];
  fixed?: readonly FixedGrant[];
  character: CharacterDraft;
  find: FindEntry;
};

function picks(selection: ChoiceSelection | undefined, entryId: string, find: FindEntry): boolean {
  return (selection?.entries ?? []).some((id) => (find(id)?.id ?? id) === entryId);
}

// A pick that gives a role, such as a spell, has nothing to do with an entry that comes without one, such as a weapon.
function isLikePickOf(choice: Choice, { type, hasRole }: FixedGrant): boolean {
  return (
    choice.type === 'pick' &&
    !choice.options &&
    (choice.from?.types ?? []).includes(type) &&
    hasRole === (choice.grantAs !== undefined)
  );
}

export function stepRows(content: StepContent): StepRows {
  const { step, choices, entryId, featureIds, hasGains, offered, fixed = [], character, find } = content;
  const canonical = (id: string) => find(id)?.id ?? id;
  const asked = new Set(askedChoices(choices).map(({ key }) => key));
  const known = [...offered, ...askedChoices(choices).map((open) => ({ ...open, step }))];
  const elsewhere = offered.filter((open) => open.step.id !== step.id && !asked.has(open.key));
  const elsewhereOf = (featureId: string) => elsewhere.filter((open) => featureOf(open, known, find) === featureId);
  const direct = new Set(character.entries.map(({ id }) => canonical(id)));
  const grantsOf = (featureId: string): StepGrant[] =>
    fixed.flatMap((grant) => {
      const { from, label } = grant;
      const isOfFeature = from.some((id) => canonical(id) === featureId);
      const there = offered.find(
        (open) => open.step.kind === 'choices' && open.step.id !== step.id && isLikePickOf(open.choice, grant),
      );
      return isOfFeature && !below.includes(grant) && there ? [{ step: there.step, name: label }] : [];
    });
  const rowOf = (featureId: string, own: readonly ShownChoice[]): StepRow => ({
    id: featureId,
    featureId,
    ...(step.kind === 'choices' && direct.has(featureId) && { isSource: true }),
    choices: own,
    elsewhere: elsewhereOf(featureId),
    grants: grantsOf(featureId),
  });

  const ofFeature = new Map<string, ShownChoice[]>();
  const before: StepRow[] = [];
  const after: StepRow[] = [];
  const loose: ShownChoice[] = [];
  const shown = step.kind === 'choices' ? withJoinedLists(choices, step) : choices;
  const sources = askedChoices(choices).flatMap((open) => featureOf({ ...open, step }, known, find) ?? []);
  // With several sources each gets a block, also one that names no feature.
  const hasSourceRows = step.kind === 'choices' && !hasGains && new Set(sources).size > 1;
  for (const open of shown) {
    const featureId = featureOf({ ...open, step }, known, find);
    if (featureId !== null && (!direct.has(featureId) || hasSourceRows)) {
      ofFeature.set(featureId, [...(ofFeature.get(featureId) ?? []), open]);
    } else if (step.kind !== 'select-entry') {
      loose.push(open);
    } else {
      const group = entryId !== null && featureId === canonical(entryId) ? before : after;
      group.push({ id: open.key, featureId: null, choices: [open], elsewhere: [] });
    }
  }

  const inRows = askedChoices([...ofFeature.values()].flat());
  // The rows of gains already show what the character gets.
  const below =
    step.kind === 'choices' && !hasGains
      ? fixed.filter((grant) => !ofFeature.has(grant.id) && inRows.some(({ choice }) => isLikePickOf(choice, grant)))
      : [];
  const listed = [...new Set(featureIds.map(canonical))];
  const rows = [...before, ...listed.map((id) => rowOf(id, ofFeature.get(id) ?? [])), ...after];
  const pending = [...ofFeature.keys()].filter((id) => !listed.includes(id));
  const placedUnder = new Map<StepRow, StepRow>();
  const pickerOf = (featureId: string) =>
    rows.find((row) =>
      [...row.choices, ...row.elsewhere].some(({ key }) => picks(character.choices[key], featureId, find)),
    );
  let next = pending.findIndex(pickerOf);
  while (next >= 0) {
    const [featureId] = pending.splice(next, 1);
    const picker = pickerOf(featureId!)!;
    const row = rowOf(featureId!, ofFeature.get(featureId!)!);
    rows.splice(rows.indexOf(placedUnder.get(picker) ?? picker) + 1, 0, row);
    placedUnder.set(picker, row);
    next = pending.findIndex(pickerOf);
  }
  rows.push(...pending.map((id) => rowOf(id, ofFeature.get(id)!)));

  return {
    rows,
    loose,
    startsLoose: loose.length > 0 && loose[0]!.key === choices[0]?.key,
    entryElsewhere: entryId === null ? [] : elsewhereOf(canonical(entryId)),
    below,
  };
}
