import type { Entry, PluginPack } from '@lorewyrm/plugin-api';

import { entriesOf, type InspectedPackage, nameOf, textsOf } from './inspected-package.ts';
import { type EntryIndex, matchingEntries, ownedChoice, type Relations } from './relations.ts';

export const GapKind = {
  Invalid: 'invalid' as GapKind,
  UnknownReference: 'unknown-reference' as GapKind,
  EmptyChoice: 'empty-choice' as GapKind,
  MissingTranslation: 'missing-translation' as GapKind,
  NoMembers: 'no-members' as GapKind,
  Unreachable: 'unreachable' as GapKind,
  Untranslated: 'untranslated' as GapKind,
  MissingDescription: 'missing-description' as GapKind,
  MissingSummary: 'missing-summary' as GapKind,
};
export type GapKind =
  | 'invalid'
  | 'unknown-reference'
  | 'empty-choice'
  | 'missing-translation'
  | 'no-members'
  | 'unreachable'
  | 'untranslated'
  | 'missing-description'
  | 'missing-summary';

export type Gap = { kind: GapKind; isHint: boolean; entryId?: string; message: string };

export const gapTitles: Record<GapKind, string> = {
  invalid: 'Invalid',
  'unknown-reference': 'Unknown reference',
  'empty-choice': 'Choice without entries',
  'missing-translation': 'Missing translation',
  'no-members': 'Nothing belongs to it',
  unreachable: 'Never granted or offered',
  untranslated: 'Untranslated on purpose',
  'missing-description': 'No description',
  'missing-summary': 'No short description',
};

const idPattern = /^[a-z0-9-]+:[a-z0-9-]+:[a-z0-9-]+$/;
const entryLink = /\]\(\s*<?entry:([^)\s>]+)/g;
const textFields = ['id', 'name', 'description', 'summary', 'variants', 'sources'];

function strings(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  return value !== null && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

function linkedIds(text: unknown): string[] {
  return strings(text).flatMap((item) => [...item.matchAll(entryLink)].map((match) => match[1]!));
}

function referencedIds(value: unknown, system: string): string[] {
  return strings(value).filter((item) => item.startsWith(`${system}:`) && idPattern.test(item));
}

function isKnown(id: string, index: EntryIndex): boolean {
  return index.byId.has(id);
}

export function findGaps(
  inspected: InspectedPackage,
  { index, relations, isPluginKnown }: { index: EntryIndex; relations: Relations; isPluginKnown: boolean },
): Gap[] {
  const entries = entriesOf(inspected);
  // Why: without the plugin nobody can tell whether a content pack points to nothing or to an entry of the plugin.
  const isUnsure = !isPluginKnown;
  const { system } = inspected;

  const unknown = (ids: string[], where: string, entryId?: string): Gap[] =>
    [...new Set(ids)]
      .filter((id) => !isKnown(id, index))
      .map((id) => ({
        kind: GapKind.UnknownReference,
        isHint: isUnsure,
        entryId,
        message: `${where}${id} is unknown`,
      }));

  const gaps: Gap[] = inspected.problems.map((problem) => ({ kind: GapKind.Invalid, isHint: false, ...problem }));

  for (const entry of entries) {
    const structured = Object.fromEntries(Object.entries(entry).filter(([key]) => !textFields.includes(key)));
    const ids = [...referencedIds(structured, system), ...linkedIds([entry.description, entry.variants])];
    gaps.push(...unknown(ids, '', entry.id));

    for (const level of relations.levels.get(entry.id) ?? []) {
      for (const choice of level.choices.filter(({ filter, found }) => filter && found.length === 0)) {
        const at = choice.level === undefined ? '' : ` at level ${choice.level}`;
        gaps.push({
          kind: GapKind.EmptyChoice,
          isHint: isUnsure,
          entryId: entry.id,
          message: `the choice “${choice.label}”${at} finds no ${choice.filter!.types?.join(' or ') ?? 'entry'}`,
        });
      }
    }
  }

  for (const part of inspected.parts) {
    for (const entry of part.entries) {
      gaps.push(...translationGaps(entry, part.languages));
    }
    for (const book of part.books) {
      for (const chapter of book.chapters) {
        for (const section of chapter.sections) {
          gaps.push(...unknown(linkedIds(section.text), `${book.source}, section ${chapter.id}/${section.id}: `));
        }
      }
    }
  }

  if (inspected.plugin) {
    gaps.push(...pluginPackGaps(inspected.plugin.pack, system, index, unknown));
  }
  gaps.push(...memberGaps(entries, index, relations), ...unreachableGaps(entries, index, relations));
  return gaps;
}

function translationGaps(entry: Entry, languages: string[]): Gap[] {
  const gaps: Gap[] = [];
  for (const language of languages) {
    const missing = [
      ...(textsOf(entry.name)[language] ? [] : ['name']),
      ...(entry.description && !textsOf(entry.description)[language] ? ['description'] : []),
      ...(entry.summary && !textsOf(entry.summary)[language] ? ['summary'] : []),
    ];
    if (missing.length > 0) {
      const isOnPurpose = entry.untranslated?.includes(language) ?? false;
      gaps.push({
        kind: isOnPurpose ? GapKind.Untranslated : GapKind.MissingTranslation,
        isHint: isOnPurpose,
        entryId: entry.id,
        message: `no ${language} text for ${missing.join(' and ')}`,
      });
    }
  }
  if (!entry.description) {
    gaps.push({ kind: GapKind.MissingDescription, isHint: true, entryId: entry.id, message: 'no description' });
  }
  if (!entry.summary) {
    gaps.push({ kind: GapKind.MissingSummary, isHint: true, entryId: entry.id, message: 'no summary' });
  }
  return gaps;
}

function pluginPackGaps(
  pack: PluginPack,
  system: string,
  index: EntryIndex,
  unknown: (ids: string[], where: string) => Gap[],
): Gap[] {
  const { entries: _, ...rest } = pack;
  const gaps = unknown(referencedIds(rest, system), 'pack.json: ');
  for (const workflow of pack.workflows ?? []) {
    for (const step of workflow.steps) {
      const filters = [
        ...(step.entries ? [{ label: step.id, filter: step.entries }] : []),
        ...(step.choices ?? [])
          .map((choice) => ownedChoice(choice, undefined, index))
          .flatMap(({ label, filter }) => (filter ? [{ label, filter }] : [])),
      ];
      for (const { label, filter } of filters.filter((item) => matchingEntries(item.filter, index).length === 0)) {
        gaps.push({
          kind: GapKind.EmptyChoice,
          isHint: false,
          message: `workflow ${workflow.id}, step ${step.id}: “${label}” finds no ${filter.types?.join(' or ') ?? 'entry'}`,
        });
      }
    }
  }
  return gaps;
}

function memberGaps(entries: Entry[], index: EntryIndex, { members }: Relations): Gap[] {
  const own = new Set(entries.map((entry) => entry.id));
  return [...index.byType.values()].flatMap((owners) => {
    const memberTypes = new Set(owners.flatMap((owner) => [...(members.get(owner.id)?.keys() ?? [])]));
    return [...memberTypes].flatMap((type) => {
      const without = owners.filter((owner) => !members.get(owner.id)?.has(type));
      if (without.length * 2 > owners.length) {
        return [];
      }
      return without
        .filter((owner) => own.has(owner.id))
        .map((owner) => ({
          kind: GapKind.NoMembers,
          isHint: true,
          entryId: owner.id,
          message: `no ${type} belongs to ${nameOf(owner)}, other entries of the type ${owner.type} have one`,
        }));
    });
  });
}

function unreachableGaps(entries: Entry[], index: EntryIndex, { reachable }: Relations): Gap[] {
  const mostlyGranted = new Set(
    [...index.byType].flatMap(([type, all]) =>
      all.filter((entry) => reachable.has(entry.id)).length * 2 > all.length ? [type] : [],
    ),
  );
  return entries
    .filter((entry) => mostlyGranted.has(entry.type) && !reachable.has(entry.id))
    .map((entry) => ({
      kind: GapKind.Unreachable,
      isHint: true,
      entryId: entry.id,
      message: `no grant and no choice leads to it, unlike most entries of the type ${entry.type}`,
    }));
}
