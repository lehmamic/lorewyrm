import {
  type CharacterDraft,
  type CharacterEntry,
  type ChoiceSelection,
  splitPickKey,
  type TracedEntry,
} from '@lorewyrm/plugin-api';

import type { PickMember } from '../features/chosen-lists';
import { type Choose, restoredFollowUps, splitChoose } from '../features/list-selection';
import { answersOfPicks, comparable, countOf, leftOf, missingAnswer, picksOf } from '../features/pick-counts';
import { closedMadeKeys, type PickPlace, placeOfPick, withPickLast } from '../features/repeated-picks';
import { traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
import { isPurchase, ownEntries, type Purchase, purchasesOf, quantityOf, withPurchase } from './shop/purchases';
import { nameStepId } from './visible-steps';

export type StartValues = Record<string, number>;

export type WorkflowDraftState = {
  stepId: string;
  // Where the name step was opened from, a draft that is closed there opens here again.
  resumeStepId?: string;
  name: string;
  character: CharacterDraft;
  startValues: StartValues;
  isCleanupPending?: boolean;
  // What fell away with a replaced entry, by its id, until it is selected again. It is never saved.
  shelf?: Readonly<Record<string, Shelved>>;
  // Fell away with their source, kept until a step has named them, never saved.
  fallen?: CharacterDraft['choices'];
};

type Shelved = Pick<CharacterDraft, 'choices' | 'values'>;

export type ValueChanges = Record<string, number | null>;

export type WorkflowDraftAction =
  | { type: 'goTo'; stepId: string }
  | { type: 'rename'; name: string }
  | { type: 'selectEntry'; entryId: string; replaces: readonly string[] }
  | { type: 'toggleEntry'; entryId: string }
  | { type: 'toggleEquipped'; entryId: string }
  | ({ type: 'setPurchase' } & Purchase)
  | ({ type: 'addPurchase' } & Purchase)
  | { type: 'restorePurchases'; purchases: readonly CharacterEntry[] }
  | { type: 'setValues'; values: ValueChanges }
  | (Choose & { joined?: JoinedList })
  | { type: 'setDetail'; field: string; text: string }
  | { type: 'forgetFallen'; keys: readonly string[] }
  | { type: 'restoreChoices'; choices: CharacterDraft['choices'] }
  | { type: 'cleanUp' };

// former is where a pick was before, it goes back there.
type JoinedList = { members: readonly PickMember[]; former: CharacterDraft['choices'] };

export const equippedRole = 'equipped';

function withValues(values: CharacterDraft['values'], changes: ValueChanges): CharacterDraft['values'] {
  const next = { ...values };
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) {
      delete next[key];
    } else {
      next[key] = value;
    }
  }
  return next;
}

export function writtenTargets(selection: ChoiceSelection | undefined): string[] {
  return [...(selection?.rolls ? Object.keys(selection.assign ?? {}) : []), ...Object.keys(selection?.spend ?? {})];
}

function startValuesFor(targets: readonly string[], startValues: StartValues): ValueChanges {
  return Object.fromEntries(targets.map((key) => [key, startValues[key] ?? null]));
}

function resetOf(selections: (ChoiceSelection | undefined)[], startValues: StartValues): ValueChanges {
  return startValuesFor(selections.flatMap(writtenTargets), startValues);
}

function withoutChoices(
  { character, startValues }: WorkflowDraftState,
  isDropped: (key: string) => boolean,
): CharacterDraft {
  const choices = Object.entries(character.choices);
  const removed = choices.filter(([key]) => isDropped(key));

  return {
    ...character,
    choices: Object.fromEntries(choices.filter(([key]) => !isDropped(key))),
    values: withValues(
      character.values,
      resetOf(
        removed.map(([, selection]) => selection),
        startValues,
      ),
    ),
  };
}

function belongsTo(ids: readonly string[]) {
  return (key: string) => ids.some((id) => key.startsWith(`${id}#`));
}

function withoutEntries(state: WorkflowDraftState, ids: readonly string[]): CharacterDraft {
  const entries = state.character.entries.filter((entry) => isPurchase(entry) || !ids.includes(entry.id));
  const gone = ids.filter((id) => !entries.some((entry) => entry.id === id));
  return { ...withoutChoices(state, belongsTo(gone)), entries };
}

function withDetail(character: CharacterDraft, field: string, text: string): CharacterDraft {
  const { [field]: _, ...others } = (character.data?.details ?? {}) as Record<string, unknown>;
  return { ...character, data: { ...character.data, details: text === '' ? others : { ...others, [field]: text } } };
}

function withEntry(
  character: CharacterDraft,
  entryId: string,
  change: (entry: CharacterEntry) => CharacterEntry,
): CharacterDraft {
  return {
    ...character,
    entries: character.entries.map((entry) => (entry.id === entryId && !isPurchase(entry) ? change(entry) : entry)),
  };
}

function choose(
  { character, startValues }: WorkflowDraftState,
  key: string,
  selection: ChoiceSelection | null,
  values: ValueChanges = {},
): CharacterDraft {
  const { [key]: previous, ...choices } = character.choices;

  return {
    ...character,
    choices: selection ? { ...choices, [key]: selection } : choices,
    values: withValues(character.values, { ...resetOf([previous], startValues), ...values }),
  };
}

export function workflowDraftReducer(state: WorkflowDraftState, action: WorkflowDraftAction): WorkflowDraftState {
  const { character } = state;
  switch (action.type) {
    case 'goTo':
      return {
        ...state,
        stepId: action.stepId,
        resumeStepId: action.stepId === nameStepId ? (state.resumeStepId ?? state.stepId) : undefined,
      };
    case 'rename':
      return { ...state, name: action.name };
    case 'selectEntry': {
      if (ownEntries(character).some((entry) => entry.id === action.entryId)) {
        return state;
      }
      const cleared = withoutEntries(state, action.replaces);
      return { ...state, character: { ...cleared, entries: [...cleared.entries, { id: action.entryId }] } };
    }
    case 'toggleEntry':
      return {
        ...state,
        character: ownEntries(character).some((entry) => entry.id === action.entryId)
          ? withoutEntries(state, [action.entryId])
          : { ...character, entries: [...character.entries, { id: action.entryId }] },
      };
    case 'toggleEquipped':
      return {
        ...state,
        character: withEntry(character, action.entryId, ({ as: role, ...entry }) =>
          role === equippedRole ? entry : { ...entry, as: equippedRole },
        ),
      };
    case 'setPurchase':
      return { ...state, character: { ...character, entries: withPurchase(character.entries, action) } };
    case 'addPurchase': {
      const { entryId: id, bundle } = action;
      const quantity = action.quantity + quantityOf(purchasesOf(character), { id, bundle });
      return {
        ...state,
        character: { ...character, entries: withPurchase(character.entries, { ...action, quantity }) },
      };
    }
    case 'restorePurchases':
      return { ...state, character: { ...character, entries: [...ownEntries(character), ...action.purchases] } };
    case 'setValues':
      return { ...state, character: { ...character, values: withValues(character.values, action.values) } };
    case 'choose': {
      const { drops, resets = [] } = action;
      const kept = drops ? { ...state, character: withoutChoices(state, (key) => drops.includes(key)) } : state;
      const values = { ...startValuesFor(resets, state.startValues), ...action.values };
      return { ...state, character: choose(kept, action.key, action.selection, values) };
    }
    case 'setDetail':
      return { ...state, character: withDetail(character, action.field, action.text) };
    case 'forgetFallen': {
      const fallen = Object.entries(state.fallen ?? {}).filter(([key]) => !action.keys.includes(key));
      return { ...state, fallen: Object.fromEntries(fallen) };
    }
    case 'restoreChoices':
      return {
        ...state,
        character: Object.entries(action.choices).reduce(
          (restoring, [key, selection]) => choose({ ...state, character: restoring }, key, selection),
          character,
        ),
      };
    case 'cleanUp':
      return state;
  }
}

function isSameJson(left: unknown, right: unknown): boolean {
  if (typeof left !== 'object' || typeof right !== 'object' || !left || !right) {
    return left === right;
  }
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => isSameJson((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]))
  );
}

type Choices = CharacterDraft['choices'];

function repeatsGone(from: Choices, to: Choices, base: string): number {
  const gone = Object.entries(from)
    .filter(([key]) => splitPickKey(key).base !== base)
    .flatMap(([key, selection]) => {
      const picks = picksOf(selection);
      return leftOf(picks, picksOf(to[key])).filter((id) => countOf(picks, id) > 1);
    });
  return gone.length;
}

function standInOrder(answers: readonly string[], all: readonly string[]): boolean {
  let next = 0;
  for (const answer of all) {
    next += answer === answers[next] ? 1 : 0;
  }
  return next === answers.length;
}

// The server decides the same way. Only a pick that went or came elsewhere explains answers at other keys.
export function hasOtherPicks(choices: Choices, kept: Choices, key: string): boolean {
  const { base } = splitPickKey(key);
  const [now, before] = [choices, kept].map((all) => answersOfPicks(all, base));
  if ([...now!, ...before!].every(([one]) => splitPickKey(one).pick === 1)) {
    return false;
  }
  const [after, former] = [now, before].map((all) => all!.map(([, answer]) => comparable(answer)));
  const come = repeatsGone(choices, kept, base);
  return (
    (repeatsGone(kept, choices, base) > 0 && standInOrder(after!, former!)) ||
    (come > 0 && standInOrder(former!, after!) && after!.length - former!.length <= come)
  );
}

// Changes of earlier choices that nothing offers any more, the server refuses to save them.
export function lockedChanges(
  character: CharacterDraft,
  kept: CharacterDraft['choices'],
  offeredKeys: ReadonlySet<string>,
  openKeys: ReadonlySet<string>,
): CharacterDraft['choices'] {
  const changed = Object.entries(kept).filter(
    ([key, selection]) =>
      !offeredKeys.has(key) &&
      (key in character.choices || openKeys.has(key)) &&
      !isSameJson(character.choices[key], selection),
  );
  return Object.fromEntries(
    changed.flatMap(([key, selection]) => {
      if (!hasOtherPicks(character.choices, kept, key)) {
        return [[key, selection]];
      }
      // When one of several picks goes, the answers of the others stand at another key
      const missing = key in character.choices ? undefined : missingAnswer(kept, character.choices, key);
      return missing ? [[key, missing]] : [];
    }),
  );
}

function ownerOf(key: string): string {
  return key.slice(0, key.lastIndexOf('#'));
}

function withoutOrphans(state: WorkflowDraftState, find: PackFind): WorkflowDraftState {
  const traced = traceEntries(state.character, find);
  const ids = new Set(traced.map(({ id }) => id));
  const isOrphan = (key: string) => ownerOf(key).includes(':') && !ids.has(ownerOf(key));

  if (!Object.keys(state.character.choices).some(isOrphan)) {
    return { ...state, isCleanupPending: false };
  }
  if (traced.some(({ entry }) => !entry)) {
    return { ...state, isCleanupPending: true };
  }
  return withoutOrphans({ ...state, character: withoutChoices(state, isOrphan) }, find);
}

function fallenFrom(before: CharacterDraft, after: CharacterDraft): Shelved {
  const choices = Object.fromEntries(Object.entries(before.choices).filter(([key]) => !(key in after.choices)));
  const written = Object.values(choices).flatMap(writtenTargets);
  const values = written.flatMap((key) => (key in before.values ? [[key, before.values[key]!]] : []));
  return { choices, values: Object.fromEntries(values) };
}

// What was chosen since wins over what comes back.
function restored(character: CharacterDraft, shelved: Shelved): CharacterDraft {
  const added = Object.entries(shelved.choices).filter(([key]) => !(key in character.choices));
  const taken = new Set(Object.values(character.choices).flatMap(writtenTargets));
  const values = added
    .flatMap(([, selection]) => writtenTargets(selection))
    .filter((key) => !taken.has(key) && key in shelved.values)
    .map((key) => [key, shelved.values[key]!]);
  return {
    ...character,
    choices: { ...character.choices, ...Object.fromEntries(added) },
    values: { ...character.values, ...Object.fromEntries(values) },
  };
}

function withShelf(
  before: WorkflowDraftState,
  after: WorkflowDraftState,
  { entryId, replaces }: { entryId: string; replaces: readonly string[] },
  find: PackFind,
): WorkflowDraftState {
  const { [entryId]: shelved, ...others } = before.shelf ?? {};
  const [replaced] = replaces;
  const shelf =
    replaced === undefined ? others : { ...others, [replaced]: fallenFrom(before.character, after.character) };
  const next = { ...after, shelf };
  return shelved ? withoutOrphans({ ...next, character: restored(next.character, shelved) }, find) : next;
}

// What waited for an entry to load falls away late, it belongs to the entry that was replaced last.
function withLateFallen(before: WorkflowDraftState, after: WorkflowDraftState): WorkflowDraftState {
  const replaced = Object.keys(before.shelf ?? {}).at(-1);
  if (replaced === undefined || before.character === after.character) {
    return after;
  }
  const { choices, values } = before.shelf![replaced]!;
  const late = fallenFrom(before.character, after.character);
  const shelved = { choices: { ...late.choices, ...choices }, values: { ...late.values, ...values } };
  return { ...after, shelf: { ...before.shelf, [replaced]: shelved } };
}

// A pick that goes closes its choices although another one keeps their entry, a level that another entry took does too.
function closedChoices(before: readonly TracedEntry[], after: readonly TracedEntry[]): ReadonlySet<string> {
  const keysOf = (traced: readonly TracedEntry[]) => traced.flatMap(({ choices }) => choices.map(({ key }) => key));
  const open = new Set(keysOf(after));
  return new Set(keysOf(before).filter((key) => !open.has(key)));
}

function withoutGone(state: WorkflowDraftState, next: WorkflowDraftState, find: PackFind): WorkflowDraftState {
  const before = traceEntries(state.character, find);
  const after = traceEntries(next.character, find);
  const left = new Set(after.map(({ id }) => id));
  const isOfGone = belongsTo(before.map(({ id }) => id).filter((id) => !left.has(id)));
  const closed = closedChoices(before, after);
  const isClosed = (key: string) => closed.has(key) && (find.entryLevels !== undefined || splitPickKey(key).pick > 1);
  const isDropped = (key: string) => isOfGone(key) || isClosed(key);
  const cleaned = Object.keys(next.character.choices).some(isDropped)
    ? { ...next, character: withoutChoices(next, isDropped) }
    : next;
  return withoutOrphans(cleaned, find);
}

function reduceJoined(
  state: WorkflowDraftState,
  action: Choose,
  { members, former }: JoinedList,
  find: PackFind,
): WorkflowDraftState {
  const reduced = splitChoose(action, members, state.character.choices, former).reduce(
    (current, one) => reduceWithEntries(current, one, find),
    state,
  );
  const choices = restoredFollowUps(members, state.character.choices, reduced.character.choices, former);
  return withFallen(reduced, { ...reduced, character: { ...reduced.character, choices } });
}

// What was chosen again is no longer missed, what the player took back was never missed.
function withFallen(before: WorkflowDraftState, after: WorkflowDraftState, takenBack?: string): WorkflowDraftState {
  const gone = Object.entries(before.character.choices).filter(([key]) => key !== takenBack);
  const fallen = Object.entries({ ...after.fallen, ...Object.fromEntries(gone) }).filter(
    ([key]) => !(key in after.character.choices),
  );
  return fallen.length > 0 || after.fallen ? { ...after, fallen: Object.fromEntries(fallen) } : after;
}

// Choices that stay open without any pick of this option, another source of the same entry brings them.
function keysWithoutPicks(character: CharacterDraft, { key, id }: PickPlace, find: PackFind): ReadonlySet<string> {
  const { options, entries, ...selection } = character.choices[key]!;
  const others = {
    ...selection,
    ...(options && { options: options.filter((one) => one !== id) }),
    ...(entries && { entries: entries.filter((one) => one !== id) }),
  };
  const traced = traceEntries({ ...character, choices: { ...character.choices, [key]: others } }, find);
  return new Set(traced.flatMap(({ choices }) => choices.map((open) => open.key)));
}

function chooseWithEntries(
  state: WorkflowDraftState,
  { removed, states, joined, ...action }: Choose & { joined?: JoinedList },
  find: PackFind,
): WorkflowDraftState {
  const { character } = state;
  const { choices } = character;
  const keys = joined ? joined.members.map(({ key }) => key) : [action.key];
  const place = removed && placeOfPick(keys, choices, removed.index);
  const around = {
    choices,
    traced: place ? traceEntries(character, find) : [],
    states,
    keysBeside: place ? keysWithoutPicks(character, place, find) : new Set<string>(),
  };
  const start = place
    ? { ...state, character: { ...character, choices: withPickLast(place, { ...around, choice: removed.choice }) } }
    : state;
  const chosen = joined
    ? reduceJoined(start, { ...action, removed }, joined, find)
    : reduceWithEntries(start, action, find);
  return withoutClosedMade(chosen, states, find);
}

function withoutClosedMade(state: WorkflowDraftState, states: Choose['states'], find: PackFind): WorkflowDraftState {
  const closed = closedMadeKeys(state.character.choices, states);
  if (closed.length === 0) {
    return state;
  }
  const cleaned = withoutGone(
    state,
    { ...state, character: withoutChoices(state, (key) => closed.includes(key)) },
    find,
  );
  return withoutClosedMade(withFallen(state, cleaned), states, find);
}

export function reduceWithEntries(
  state: WorkflowDraftState,
  action: WorkflowDraftAction,
  find: PackFind,
): WorkflowDraftState {
  if (action.type === 'cleanUp') {
    return state.isCleanupPending ? withFallen(state, withLateFallen(state, withoutOrphans(state, find))) : state;
  }
  if (action.type === 'choose' && (action.joined || action.removed || action.states)) {
    return chooseWithEntries(state, action, find);
  }
  const next = workflowDraftReducer(state, action);
  const { entries, choices } = state.character;
  if (next.character.entries === entries && next.character.choices === choices) {
    return next;
  }
  const cleaned = withoutGone(state, next, find);
  const reduced = action.type === 'selectEntry' ? withShelf(state, cleaned, action, find) : cleaned;
  return withFallen(state, reduced, action.type === 'choose' ? action.key : undefined);
}
