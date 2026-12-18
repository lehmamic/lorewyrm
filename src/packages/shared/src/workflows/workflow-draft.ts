import type { CharacterDraft, CharacterEntry, ChoiceSelection } from '@dm-tool/system-api';

export type StartValues = Record<string, number>;

export type WorkflowDraftState = {
  stepId: string;
  name: string;
  character: CharacterDraft;
  startValues: StartValues;
};

export type ValueChanges = Record<string, number | null>;

export type WorkflowDraftAction =
  | { type: 'goTo'; stepId: string }
  | { type: 'rename'; name: string }
  | { type: 'selectEntry'; entryId: string; replaces: readonly string[] }
  | { type: 'toggleEntry'; entryId: string }
  | { type: 'toggleEquipped'; entryId: string }
  | { type: 'setValues'; values: ValueChanges }
  | { type: 'choose'; key: string; selection: ChoiceSelection | null; values?: ValueChanges };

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

function resetOf(selections: (ChoiceSelection | undefined)[], startValues: StartValues): ValueChanges {
  return Object.fromEntries(selections.flatMap(writtenTargets).map((key) => [key, startValues[key] ?? null]));
}

function withoutEntries(state: WorkflowDraftState, ids: readonly string[]): CharacterDraft {
  const { character, startValues } = state;
  const belongs = (key: string) => ids.some((id) => key.startsWith(`${id}#`));
  const removed = Object.entries(character.choices).filter(([key]) => belongs(key));

  return {
    ...character,
    entries: character.entries.filter((entry) => !ids.includes(entry.id)),
    choices: Object.fromEntries(Object.entries(character.choices).filter(([key]) => !belongs(key))),
    values: withValues(
      character.values,
      resetOf(
        removed.map(([, selection]) => selection),
        startValues,
      ),
    ),
  };
}

function withEntry(
  character: CharacterDraft,
  entryId: string,
  change: (entry: CharacterEntry) => CharacterEntry,
): CharacterDraft {
  return {
    ...character,
    entries: character.entries.map((entry) => (entry.id === entryId ? change(entry) : entry)),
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
      return { ...state, stepId: action.stepId };
    case 'rename':
      return { ...state, name: action.name };
    case 'selectEntry': {
      if (character.entries.some((entry) => entry.id === action.entryId)) {
        return state;
      }
      const cleared = withoutEntries(state, action.replaces);
      return { ...state, character: { ...cleared, entries: [...cleared.entries, { id: action.entryId }] } };
    }
    case 'toggleEntry':
      return {
        ...state,
        character: character.entries.some((entry) => entry.id === action.entryId)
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
    case 'setValues':
      return { ...state, character: { ...character, values: withValues(character.values, action.values) } };
    case 'choose':
      return { ...state, character: choose(state, action.key, action.selection, action.values) };
  }
}
