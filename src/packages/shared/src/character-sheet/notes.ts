import { type CharacterPlay, noteLimits, type SheetField, storedNotesLength } from '@lorewyrm/plugin-api';

import { mergePatch, type PlayPatch } from './merge-patch';

// The text a notes field shows: a group of play.noteGroups, or play.notes for null
export type NoteGroup = string | null;

const plainBind = 'notes';
const groupPrefix = `${plainBind}.`;
const groupId = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const longestGroupId = 64;

export function noteGroupOf({ bind }: Pick<SheetField, 'bind'>): NoteGroup {
  const id = bind.startsWith(groupPrefix) ? bind.slice(groupPrefix.length) : '';
  return id.length <= longestGroupId && groupId.test(id) ? id : null;
}

export function noteBind(group: NoteGroup): string {
  return group === null ? plainBind : `${groupPrefix}${group}`;
}

export function noteText(play: CharacterPlay | undefined, group: NoteGroup): string {
  if (group === null) {
    return play?.notes ?? '';
  }
  const groups = play?.noteGroups ?? {};
  return Object.hasOwn(groups, group) ? groups[group]! : '';
}

export function noteLimit(group: NoteGroup): number {
  return group === null ? noteLimits.notes : noteLimits.group;
}

export function notePatch(group: NoteGroup, text: string): PlayPatch {
  const stored = text.trim() ? text : null;
  return group === null ? { notes: stored } : { noteGroups: { [group]: stored } };
}

// The server refuses the same: all notes over the budget, and longer than before
export function areNotesTooLong(play: CharacterPlay | undefined, group: NoteGroup, text: string): boolean {
  if (!text.trim()) {
    return false;
  }
  const length = storedNotesLength(mergePatch(play ?? {}, notePatch(group, text)));
  return length > noteLimits.storedTotal && length > storedNotesLength(play ?? {});
}
