import type { CharacterDraft, MigrateRequest } from '@lorewyrm/plugin-api';

// Why: a plugin migrates the choices only, additions of the game master stay as they are.
export async function migrateChoices(
  { character, fromVersion }: MigrateRequest,
  migrate: (request: MigrateRequest) => Promise<CharacterDraft>,
): Promise<CharacterDraft> {
  const { additions, ...choices } = character;
  const migrated = { ...(await migrate({ character: choices, fromVersion })) };
  delete migrated.additions;

  return additions ? { ...migrated, additions } : migrated;
}
