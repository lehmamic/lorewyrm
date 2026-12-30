import {
  type CharacterDraft,
  type ChoiceSelection,
  type KeptChoices,
  type PluginPack,
  type Shop,
  shopOffers,
  splitPickKey,
  type Workflow,
  type WorkflowStep,
} from '@lorewyrm/plugin-api';

import { choicesOfOfferedStep } from '../../features/offered-choices';
import { leftOf } from '../../features/pick-counts';
import { entryPart, joinParts, type TextPart, textPart } from '../../links/text-part';
import type { Measures } from '../../measures/use-measures';
import type { PackFind } from '../../rule-engine/pack-find';
import type { Localize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { type ShownChoice, withJoinedLists } from '../bonus-choices';
import { fixedGrants, fixedOwned, type ShownOwnedOption } from '../fixed-owned';
import { grantedIds } from '../option-contents';
import { originOfChoice } from '../origin-of-choice';
import { ownedIdsOfStep } from '../owned-ids-of-step';
import { withPickNumber } from '../pick-number';
import { purchasesOf } from '../shop/purchases';
import { offerName } from '../shop/shop-text';
import type { StepOptionsState } from '../use-step-options';
import { selectionParts } from './selection-text';
import type { OptionsByStep } from './use-options-by-step';

export type SummaryLine = {
  id: string;
  label: string;
  origin?: { entryId: string; name: string };
  text: TextPart[] | string;
  swapped?: Swap;
};

export type Swap = { gone: TextPart[]; added: TextPart[] };

export type SummaryContext = {
  workflow: Workflow;
  character: CharacterDraft;
  pack: PluginPack;
  find: PackFind;
  localize: Localize;
  measures: Measures;
  additionOriginOf: (entryId: string) => string | undefined;
  // What the character had when the workflow started.
  kept?: KeptChoices['choices'];
};

export function shownChoices(step: WorkflowStep, { options, hasFailed }: StepOptionsState, context: SummaryContext) {
  const { workflow, character, find } = context;
  return hasFailed && !step.choices ? [] : choicesOfOfferedStep(workflow, step, options, character, find);
}

const allPicksOf = ({ options = [], entries = [] }: ChoiceSelection = {}) => [...options, ...entries];

const listOf = ({ choice }: ShownChoice) => (choice.type === 'pick' ? choice.list : undefined);

export function swapOf(
  members: readonly ShownChoice[],
  asked: readonly ShownChoice[],
  context: SummaryContext,
): Swap | undefined {
  const { character, kept } = context;
  if (!kept || members.some(({ choice }) => choice.type !== 'pick')) {
    return undefined;
  }
  const list = listOf(members[0]!);
  // A pick that only moved to another choice of its list is not swapped.
  const sharers = list ? asked.filter((open) => listOf(open) === list) : members;
  const partsBeside = (choices: CharacterDraft['choices'], others: CharacterDraft['choices']) => {
    let left = sharers.flatMap(({ key }) => allPicksOf(others[key]));
    const beside = (ids: readonly string[] | undefined) => {
      const only = leftOf(ids ?? [], left);
      left = leftOf(left, ids ?? []);
      return only;
    };
    return joinParts(
      members
        .map(({ key, choice }) => {
          const { options, entries } = choices[key] ?? {};
          const only = { options: beside(options), entries: beside(entries) };
          return selectionParts(choice, key, { ...context, character: { ...character, choices: { [key]: only } } });
        })
        .filter((parts) => parts.length > 0),
    );
  };
  const gone = partsBeside(kept, character.choices);
  const added = partsBeside(character.choices, kept);
  return gone.length > 0 && added.length > 0 ? { gone, added } : undefined;
}

export function choiceLines(step: WorkflowStep, options: StepOptionsState, context: SummaryContext): SummaryLine[] {
  const { find, localize } = context;
  const asked = shownChoices(step, options, context);
  const fields: readonly ShownChoice[] = step.kind === 'choices' ? withJoinedLists(asked, step) : asked;
  const lines: SummaryLine[] = fields.flatMap(({ key, choice, members }) => {
    const listed = members ?? [{ key, choice }];
    const text = joinParts(
      listed.map((member) => selectionParts(member.choice, member.key, context)).filter((parts) => parts.length > 0),
    );
    const label = withPickNumber(choice.label ? localize(choice.label) : choice.id, splitPickKey(key).pick);
    return text.length > 0 ? [{ id: key, label, text, swapped: swapOf(listed, asked, context) }] : [];
  });
  return lines.map((line) => {
    const isAmbiguous = lines.filter(({ label }) => label === line.label).length > 1;
    const origin = isAmbiguous ? originOfChoice(line.id, find) : null;
    return origin ? { ...line, origin: { entryId: origin.id, name: localize(origin.name) } } : line;
  });
}

function ownedOptions(step: WorkflowStep, options: StepOptionsState, context: SummaryContext): ShownOwnedOption[] {
  const { character, find, localize, additionOriginOf } = context;
  const { states, offer } = options.options;
  return [
    ...shownChoices(step, options, context).flatMap(
      ({ key, choice }) =>
        states?.[key]?.owned ?? fixedOwned({ key, choice }, character, find, localize, additionOriginOf),
    ),
    ...(offer?.owned ?? []),
  ];
}

export function alreadyOwned(
  step: WorkflowStep,
  options: StepOptionsState,
  context: SummaryContext,
  shownIds: ReadonlySet<string>,
): TextPart[] {
  const { character, find, localize, measures } = context;
  const picked = shownChoices(step, options, context).flatMap(({ key }) => character.choices[key]?.entries ?? []);
  const fixed = new Set(fixedGrants(character, context).map(({ label }) => label));
  // Another origin of what is picked is still worth a word.
  const pickedNames = new Set(
    picked.map((id) => localize(find(id)?.name ?? { en: id })).filter((name) => !fixed.has(name)),
  );
  const nameOf = (id: string | undefined, name: string): TextPart => {
    const text = measures.text(name);
    return id && find(id) ? { kind: 'entry', entryId: id, text } : textPart(text);
  };
  const distinct = new Map(
    ownedOptions(step, options, context)
      .filter(({ id, label }) => !shownIds.has(id) && !pickedNames.has(label))
      .map((option) => [`${option.label} (${option.origin})`, option]),
  );
  return joinParts(
    [...distinct.values()].map(({ id, label, origin, originEntryId }) => [
      nameOf(id, label),
      textPart(' ('),
      nameOf(originEntryId, origin),
      textPart(')'),
    ]),
  );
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
      {
        id: field.id,
        label: localize(field.label),
        text: option ? [textPart(measures.text(localize(option.label)))] : value,
      },
    ];
  });
}

export function ownedNames(step: WorkflowStep, { character, find, localize }: SummaryContext): TextPart[] {
  return joinParts(ownedIdsOfStep(step.entries, character, find).map((id) => [entryPart(id, find, localize)]));
}

export function boughtNames({ character, find, localize }: SummaryContext, shop: Shop | undefined): TextPart[] {
  return joinParts(
    purchasesOf(character).map(({ id, bundle, quantity = 1 }) => {
      const entry = find(id);
      const offer = entry && shop ? shopOffers(shop, entry).find((one) => one.bundle === bundle) : undefined;
      const [name, amount] = [entryPart(id, find, localize), ` ×${quantity}`];
      const suffix = offerName('', { bundle, label: offer?.label }, localize);
      return [name, textPart(`${suffix}${amount}`)];
    }),
  );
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
      const before = context.kept?.[key];
      const gone =
        choice.type === 'pick' ? (choice.options ?? []).filter(({ id }) => before?.options?.includes(id)) : [];
      return [
        ...entries,
        ...(before?.entries ?? []),
        ...grantedIds([...pickedOptions, ...gone]),
        ...(choice.type === 'table' ? picked : []),
      ];
    });
    const owned = ownedOptions(step, options, context).flatMap(({ id, originEntryId }) => [id, originEntryId ?? '']);
    return [...(options.options.gains ?? []), ...chosen, ...owned].filter((id) => id.includes(':'));
  });
  return [...new Set([...character.entries.map(({ id }) => id), ...ids])];
}
