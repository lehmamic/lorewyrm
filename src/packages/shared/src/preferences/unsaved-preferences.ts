import type { PlatformStorage } from '../platform/platform';

export const PreferenceField = {
  Theme: 'theme' as PreferenceField,
  Locale: 'locale' as PreferenceField,
  MeasurementSystem: 'measurementSystem' as PreferenceField,
  PaperFormat: 'paperFormat' as PreferenceField,
};
export type PreferenceField = 'theme' | 'locale' | 'measurementSystem' | 'paperFormat';

export const unsavedPreferencesStorageKey = 'dm-tool-unsaved-preferences';

type StoredMarks = { user?: unknown; fields?: unknown };

export function readUnsavedPreferences(storage: PlatformStorage, userKey: string): PreferenceField[] {
  try {
    const stored = JSON.parse(storage.get(unsavedPreferencesStorageKey) ?? 'null') as StoredMarks | null;
    const fields: unknown[] = stored?.user === userKey && Array.isArray(stored.fields) ? stored.fields : [];
    return Object.values(PreferenceField).filter((field) => fields.includes(field));
  } catch {
    return [];
  }
}

function writeUnsavedPreferences(storage: PlatformStorage, userKey: string, fields: PreferenceField[]) {
  if (fields.length > 0) {
    storage.set(unsavedPreferencesStorageKey, JSON.stringify({ user: userKey, fields }));
  } else {
    storage.remove(unsavedPreferencesStorageKey);
  }
}

export function markPreferenceUnsaved(storage: PlatformStorage, userKey: string, field: PreferenceField) {
  const others = readUnsavedPreferences(storage, userKey).filter((candidate) => candidate !== field);
  writeUnsavedPreferences(storage, userKey, [...others, field]);
}

export function markPreferencesSaved(storage: PlatformStorage, userKey: string, saved: PreferenceField[]) {
  writeUnsavedPreferences(
    storage,
    userKey,
    readUnsavedPreferences(storage, userKey).filter((field) => !saved.includes(field)),
  );
}

export function forgetUnsavedPreferences(storage: PlatformStorage) {
  storage.remove(unsavedPreferencesStorageKey);
}
