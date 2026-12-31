import { fieldOf, valueAt } from './data-path.ts';
import { type FindEntry, matchesFilter } from './entry-filter.ts';
import { choiceKey } from './helpers.ts';
import { ownedEntries } from './owned-entries.ts';
import type {
  CharacterDraft,
  CharacterEntry,
  Choice,
  Entry,
  EntryFilter,
  Grant,
  PluginPack,
  Workflow,
} from './v1/schema-types.ts';

export type EntryLevels = NonNullable<Workflow['entryLevels']> & { workflow: string };

// An entry of a closed book is not found, but its id still names the type, so it keeps its levels
export function matchesLeveled(id: string, find: FindEntry, filter: EntryFilter): boolean {
  const entry = find(id);
  return entry ? matchesFilter(entry, filter) : (filter.types ?? []).includes(id.split(':')[1] ?? '');
}

export type RisingEntry = { level: number; isFirst: boolean };

export function entryLevelsOf({ workflows = [] }: Pick<PluginPack, 'workflows'>): EntryLevels | undefined {
  const workflow = workflows.find(({ kind, entryLevels }) => kind === 'advance' && entryLevels);
  return workflow?.entryLevels && { ...workflow.entryLevels, workflow: workflow.id };
}

export function currentIdOf(id: string, find: FindEntry): string {
  return find(id)?.id ?? id;
}

export function runningPicks({ choices }: CharacterDraft, { workflow, choice }: EntryLevels): string[] {
  return choices[choiceKey(workflow, choice)]?.entries ?? [];
}

function isPickOf({ workflow, choice }: EntryLevels, key: string): boolean {
  return key.replace(/@[0-9]+#/, '#') === choiceKey(workflow, choice);
}

export function risingEntries(
  character: CharacterDraft,
  find: FindEntry,
  levels: EntryLevels,
): (id: string) => RisingEntry | undefined {
  const matches = (id: string) => matchesLeveled(id, find, levels.entries);
  const firstOf = (entries: readonly CharacterEntry[] | undefined) =>
    ownedEntries(entries)
      .map(({ id }) => id)
      .find(matches);

  const selections = Object.entries(character.choices);
  const picks = selections
    .filter(([key]) => isPickOf(levels, key))
    .flatMap(([, { entries = [] }]) => entries.slice(0, 1))
    .map((id) => currentIdOf(id, find));
  const chosen = selections
    .filter(([key]) => !key.includes(':') && !isPickOf(levels, key))
    .flatMap(([, { entries = [] }]) => entries)
    .find(matches);

  const owned = firstOf(character.entries);
  // A level-up appends its pick to the owned entries, a class chosen in the creation is older
  const isOwnedByPick = owned !== undefined && picks.includes(currentIdOf(owned, find));
  const first = isOwnedByPick ? (chosen ?? owned) : (owned ?? chosen ?? firstOf(character.additions));
  const firstId = first && currentIdOf(first, find);
  const withoutPick = Math.max(0, (character.level ?? 1) - picks.length);

  return (id) => {
    const current = currentIdOf(id, find);
    const picked = picks.filter((pick) => pick === current).length;
    if (picked === 0 && !matches(id)) {
      return undefined;
    }
    const isFirst = current === firstId;
    return { level: picked + (isFirst ? withoutPick : 0), isFirst };
  };
}

const listsOfChoice: Readonly<Record<string, readonly string[]>> = {
  assign: ['targets', 'patterns'],
  roll: ['targets'],
  table: ['dice', 'rows'],
  budget: ['items'],
};

// No import checks the data of an entry, so what is no grant or choice is left out here
function isChoice(value: unknown): value is Choice {
  const type = fieldOf(value, 'type');
  const hasList = (key: string) => Array.isArray(fieldOf(value, key));
  const isComplete =
    type === 'pick'
      ? fieldOf(value, 'count') !== undefined && hasList('options') !== (fieldOf(value, 'from') !== undefined)
      : typeof type === 'string' && Object.hasOwn(listsOfChoice, type) && listsOfChoice[type]!.every(hasList);
  return typeof fieldOf(value, 'id') === 'string' && isComplete;
}

function isGrant(value: unknown): value is Grant {
  const type = fieldOf(value, 'type');
  return type === 'entry'
    ? typeof fieldOf(value, 'entry') === 'string'
    : type === 'choice'
      ? isChoice(fieldOf(value, 'choice'))
      : typeof type === 'string';
}

export function asLaterEntry(entry: Entry, { later = {} }: EntryLevels): Entry {
  const { withoutRoles = [], withoutChoices = [], data } = later;
  const keepsRole = (role: string | undefined) => role === undefined || !withoutRoles.includes(role);
  const keepsChoice = (choice: Choice) =>
    !withoutChoices.includes(choice.id) && (choice.type !== 'pick' || keepsRole(choice.grantAs));
  const keepsGrant = (grant: Grant) =>
    grant.type === 'choice' ? keepsChoice(grant.choice) : grant.type !== 'entry' || keepsRole(grant.as);

  const instead = data === undefined ? undefined : valueAt(entry.data, data);
  const listOf = (key: string): readonly unknown[] => {
    const list = fieldOf(instead, key);
    return Array.isArray(list) ? list : [];
  };
  const { grants = [], choices = [], progression } = entry;
  return {
    ...entry,
    grants: [...grants.filter(keepsGrant), ...listOf('grants').filter(isGrant)],
    choices: [...choices.filter(keepsChoice), ...listOf('choices').filter(isChoice)],
    progression: progression && {
      ...progression,
      steps: progression.steps.map((step) => ({
        ...step,
        grants: step.grants?.filter(keepsGrant),
        choices: step.choices?.filter(keepsChoice),
      })),
    },
  };
}
