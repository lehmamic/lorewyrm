import type { CharacterPlay, LocalizedText, PluginPack, SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { noteBind, noteGroupOf, noteText } from './notes';

type Sheet = NonNullable<PluginPack['sheet']>;

// single: one notes field, named by the heading of its section. grouped: several, each a group of its own in a tab
export type NotesLook = 'single' | 'grouped';

export type NotedSection = SheetSection & { notesLook?: NotesLook };

// Why: an id of a plugin cannot start with an underscore.
export const earlierSectionId = '_notes';

export type SheetNotes = {
  play: CharacterPlay | undefined;
  isEditor: boolean;
  open: ReadonlySet<string>;
  labels: { notes: string; earlierNotes: string; earlierGroup: (id: string) => string };
};

export type ShownNote = { bind: string; sectionId: string; label: LocalizedText };

const isNotes = ({ widget }: SheetField) => widget === 'notes';

const bindOf = (field: SheetField) => noteBind(noteGroupOf(field));

function lookOf(fields: readonly SheetField[]): NotesLook | undefined {
  if (!fields.every(isNotes)) {
    return undefined;
  }
  return fields.length === 1 ? 'single' : 'grouped';
}

// Texts that no field of the sheet names, for example of a group a new version of the plugin dropped
function earlierFields(sheet: Sheet, { play, open, labels }: SheetNotes): SheetField[] {
  const named = new Set(sheet.sections.flatMap(({ fields }) => fields.filter(isNotes).map(bindOf)));
  const stored = [null, ...Object.keys(play?.noteGroups ?? {})]
    .filter((group) => noteText(play, group).trim() !== '')
    .map(noteBind);
  return [...new Set([...stored, ...open])]
    .filter((bind) => !named.has(bind))
    .map((bind) => {
      const group = noteGroupOf({ bind });
      const label = group === null ? labels.earlierNotes : labels.earlierGroup(group);
      return { id: `_earlier_${group ?? ''}`, widget: 'notes', bind, label: { en: label } };
    });
}

function withEarlier(sheet: Sheet, notes: SheetNotes): SheetSection[] {
  const earlier = earlierFields(sheet, notes);
  const [first, ...more] = earlier;
  if (!first) {
    return sheet.sections;
  }
  const last = sheet.sections.findLast(({ fields }) => fields.some(isNotes));
  if (!last) {
    const label = more.length === 0 ? first.label! : { en: notes.labels.notes };
    return [...sheet.sections, { id: earlierSectionId, label, fields: [first, ...more] }];
  }
  return sheet.sections.map((section) =>
    section === last ? { ...section, fields: [...section.fields, ...earlier] as SheetSection['fields'] } : section,
  );
}

// The notes of the sheet as this viewer sees them. Every other field stays the same object.
export function sheetWithNotes(sheet: Sheet, notes: SheetNotes): Sheet {
  const isShown = (field: SheetField) =>
    notes.isEditor || notes.open.has(bindOf(field)) || noteText(notes.play, noteGroupOf(field)).trim() !== '';

  const sections = withEarlier(sheet, notes).map((section): NotedSection => {
    if (!section.fields.some(isNotes)) {
      return section;
    }
    const fields = section.fields.flatMap((field) => {
      if (!isNotes(field)) {
        return [field];
      }
      return isShown(field) ? [{ ...field, hideEmpty: false }] : [];
    });
    return { ...section, fields: fields as SheetSection['fields'], notesLook: lookOf(section.fields) };
  });
  return { ...sheet, sections };
}

export function lastNotesTab({ sections, tabs = [] }: Sheet): string | null {
  const section = sections.findLast(({ fields, tab }) => fields.some(isNotes) && tabs.some(({ id }) => id === tab));
  return section?.tab ?? null;
}

// Each note once, with the name it has on screen
export function shownNotes(sections: readonly NotedSection[]): ShownNote[] {
  const notes = sections.flatMap((section) =>
    section.fields.filter(isNotes).map((field) => ({
      bind: bindOf(field),
      sectionId: section.id,
      label: section.notesLook === 'single' ? section.label : (field.label ?? section.label),
    })),
  );
  return notes.filter((note, index) => notes.findIndex(({ bind }) => bind === note.bind) === index);
}
