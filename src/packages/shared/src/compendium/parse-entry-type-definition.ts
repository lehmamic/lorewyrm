import type { EntryTypeDefinition } from '@lorewyrm/plugin-api';

export function parseEntryTypeDefinition(json: string | null | undefined): EntryTypeDefinition | null {
  if (!json) {
    return null;
  }
  try {
    return JSON.parse(json) as EntryTypeDefinition;
  } catch {
    return null;
  }
}
