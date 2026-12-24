const kindNames = { character: 'character', statblock: 'stat block' };

export type MigrationResult = {
  characters: { ok: number; failed: number; waitingForBook: number };
  statblocks: { ok: number; failed: number };
  failures: { kind: keyof typeof kindNames; id: string; stateVersion: string; message: string }[];
};

export function hasMigrationFailures({ characters, statblocks }: MigrationResult): boolean {
  return characters.failed + statblocks.failed > 0;
}

export function migrationLines({ characters, statblocks, failures }: MigrationResult): string[] {
  return [
    'Trial migration of what the server stores:',
    `  Characters: ${characters.ok} ok, ${characters.failed} failed, ${characters.waitingForBook} waiting for a book`,
    `  Stat blocks: ${statblocks.ok} ok, ${statblocks.failed} failed`,
    ...failures.map(({ kind, id, stateVersion, message }) =>
      onOneLineWithoutControlCharacters(
        `  - Failed ${kindNames[kind]} ${id} (state version ${stateVersion}): ${message}`,
      ),
    ),
  ];
}

function onOneLineWithoutControlCharacters(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ');
}
