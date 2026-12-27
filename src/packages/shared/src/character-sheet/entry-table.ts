import type { DerivedStats, Entry, LocalizedText, RollDescription, Sheet, SheetField } from '@lorewyrm/plugin-api';

import { isSameFact } from '../compendium/entry-fact';
import type { EntryViewValues, ViewBadge, ViewFact } from '../compendium/read-entry-view';
import { splitDescription } from '../compendium/split-description';
import type { ChosenList } from '../features/chosen-lists';
import { otherGroupId, resourceKeysOf } from '../features/feature-groups';
import type { OfferedChoice } from '../features/offered-choices';
import type { Localize } from '../rule-engine/use-localize';
import { joinedRolls, type ShownAction, type ShownMark } from './actions';
import { resourceOf, type SheetContent, shownEntries, type ShownEntry, type ShownResource } from './sheet-content';

export type EntryTableRow = ShownAction & {
  time: string | null;
  uses: ShownResource[];
  markIds: string[];
  isLocked: boolean;
};

export type EntryTableGroup = {
  id: string;
  label: LocalizedText | null;
  resources: ShownResource[];
  rows: EntryTableRow[];
};

export type EntryTableMark = { id: string; label: string };

export type EntryTableFilter = { kind: 'all' } | { kind: 'group'; id: string } | ({ kind: 'mark' } & EntryTableMark);

export type EntryTableView = {
  localize: Localize;
  measure: (text: string) => string;
  valuesOf: (entry: Entry) => EntryViewValues | null;
  isLocked: (entryId: string) => boolean;
};

type ExplainedBadge = ViewBadge & ({ entry: string } | { entry?: undefined; description: string });

type Details = Pick<EntryTableRow, 'time' | 'range' | 'properties' | 'marks' | 'markIds'>;

const noDetails: Details = { time: null, range: null, properties: null, marks: [], markIds: [] };

const columnFacts = new Set(['castingTime', 'range']);

const isExplained = (badge: ViewBadge): badge is ExplainedBadge =>
  badge.entry !== undefined || badge.description !== undefined;

function markOf(badge: ExplainedBadge): ShownMark {
  const { label } = badge;
  return badge.entry !== undefined ? { label, entry: badge.entry } : { label, description: badge.description };
}

function factsOfView(entry: Entry, values: EntryViewValues, localize: Localize): ViewFact[] {
  const head = entry.description ? splitDescription(localize(entry.description), { dropTables: false }).facts : [];
  return values.facts.map((fact) => {
    const own = head.find(({ label }) => isSameFact(label.toLowerCase(), fact.label.toLowerCase()));
    return own ? { ...fact, value: own.value } : fact;
  });
}

function detailsOf(entry: Entry, { localize, measure, valuesOf }: EntryTableView): Details {
  const values = valuesOf(entry);
  if (!values) {
    return noDetails;
  }
  const facts = factsOfView(entry, values, localize);
  const valueOf = (id: string) => facts.find((fact) => fact.id === id)?.value ?? null;
  const hasComponents = valueOf('components') !== null;
  const badges = values.badges.filter(({ id }) => !(id === 'material' && hasComponents));
  const explained = badges.filter(isExplained);
  const notes = [
    ...facts
      .filter(({ id }) => id !== 'level' && !columnFacts.has(id))
      .map(({ value, isVerbatim }) => (isVerbatim ? value : measure(value))),
    ...badges.filter((badge) => !isExplained(badge)).map(({ label }) => measure(label)),
  ];
  return {
    time: valueOf('castingTime'),
    range: valueOf('range'),
    properties: notes.join(' · ') || null,
    marks: explained.map(markOf),
    markIds: explained.map(({ id }) => id),
  };
}

function rollsOf(entryId: string, { data, find }: SheetContent): RollDescription[] {
  return data.rolls.filter(({ entry }) => entry && (find(entry)?.id ?? entry) === entryId);
}

function resourcesOf(keys: readonly string[], content: SheetContent): ShownResource[] {
  return keys.flatMap((key) => resourceOf(key, content) ?? []);
}

function rowOf(
  { id, entry }: ShownEntry,
  group: string | null,
  usesAtHeading: readonly ShownResource[],
  content: SheetContent,
  view: EntryTableView,
): EntryTableRow {
  const isLocked = view.isLocked(id);
  const ownKeys = resourceKeysOf(id, content.data.stats.actions, content.find).filter(
    (key) => !usesAtHeading.some((resource) => resource.key === key),
  );
  return {
    id,
    name: entry ? view.localize(entry.name) : id,
    group,
    ...joinedRolls(rollsOf(id, content), content.data.rolls),
    ...(entry && !isLocked ? detailsOf(entry, view) : noDetails),
    description: null,
    resource: null,
    entry: entry ? id : null,
    isGeneral: false,
    uses: resourcesOf(ownKeys, content),
    isLocked,
  };
}

export function isEntryTable({ widget, table }: SheetField, { groups }: DerivedStats): boolean {
  return widget === 'entries' && !!table && !!groups?.length;
}

export function entryTableGroups(field: SheetField, content: SheetContent, view: EntryTableView): EntryTableGroup[] {
  const { groups = [], entries = [] } = content.data.stats;
  const groupOf = new Map(entries.map(({ id, group }) => [id as string, group as string | undefined]));
  const known = new Set<string>(groups.map(({ id }) => id));
  const shown = shownEntries(field, content);
  const rowsOf = (isMember: (groupId: string | undefined) => boolean, id: string | null, uses: ShownResource[]) =>
    shown.filter((one) => isMember(groupOf.get(one.id))).map((one) => rowOf(one, id, uses, content, view));

  const named = groups.map(({ id, label, resources: keys = [] }): EntryTableGroup => {
    const resources = resourcesOf(keys, content);
    return { id, label, resources, rows: rowsOf((groupId) => groupId === id, id, resources) };
  });
  const other: EntryTableGroup = {
    id: otherGroupId,
    label: null,
    resources: [],
    rows: rowsOf((groupId) => groupId === undefined || !known.has(groupId), null, []),
  };
  return [...named, other].filter(({ rows, resources }) => rows.length > 0 || resources.length > 0);
}

export function offeredMarks(groups: readonly EntryTableGroup[]): EntryTableMark[] {
  const marks = new Map<string, string>();
  for (const { markIds, marks: shown } of groups.flatMap(({ rows }) => rows)) {
    markIds.forEach((id, index) => marks.set(id, shown[index]!.label));
  }
  return [...marks].map(([id, label]) => ({ id, label }));
}

export function withMark(groups: readonly EntryTableGroup[], markId: string): EntryTableGroup[] {
  return groups
    .map((group) => ({ ...group, rows: group.rows.filter(({ markIds }) => markIds.includes(markId)) }))
    .filter(({ rows }) => rows.length > 0);
}

function offersOnly(choice: OfferedChoice['choice'], type: string, find: SheetContent['find']): boolean {
  if (choice.type !== 'pick' || choice.options?.length) {
    return false;
  }
  const { types = [], ids = [] } = choice.from ?? {};
  return (
    (types.length > 0 && types.every((one) => one === type)) ||
    (ids.length > 0 && ids.every((id) => (find(id)?.type ?? id.split(':')[1]) === type))
  );
}

export function splitLists(
  lists: readonly ChosenList[],
  tableField: SheetField | null,
  find: SheetContent['find'],
): { inTable: ChosenList[]; others: ChosenList[] } {
  const type = tableField?.bind.split(/[.:]/)[1];
  const belongs = ({ changing }: ChosenList) =>
    !!type && changing.length > 0 && changing.every(({ choice }) => offersOnly(choice, type, find));
  return { inTable: lists.filter(belongs), others: lists.filter((list) => !belongs(list)) };
}

export function groupedResourceKeys(sheet: Sheet | undefined, stats: DerivedStats): ReadonlySet<string> {
  if (!sheet?.sections.some(({ fields }) => fields.some((field) => isEntryTable(field, stats)))) {
    return new Set();
  }
  const keys = (stats.groups ?? []).flatMap(({ resources = [] }) => resources);
  return new Set(keys.filter((key) => (stats.resources?.[key]?.max ?? 0) > 0));
}
