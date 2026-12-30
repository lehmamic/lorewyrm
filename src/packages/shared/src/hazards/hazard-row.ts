export type HazardRow = {
  id: string | null;
  name: string;
  entryId: string;
  quantity: number;
  note: string | null;
  // Null while it is not in the initiative
  initiative: number | null;
  // Null leaves the level to the rule system
  level: number | null;
};

export type SavedHazard = {
  readonly id: string;
  readonly name: string;
  readonly entryId: string;
  readonly quantity: number;
  readonly note: string | null | undefined;
  readonly initiative: number | null | undefined;
  readonly level: number | null | undefined;
};

export const maxNoteLength = 2000;

export function hazardRowsOf(hazards: readonly SavedHazard[]): HazardRow[] {
  return hazards.map(({ id, name, entryId, quantity, note, initiative, level }) => ({
    id,
    name,
    entryId,
    quantity,
    note: note ?? null,
    initiative: initiative ?? null,
    level: level ?? null,
  }));
}

export function newHazardRow({ id, name }: { id: string; name: string }): HazardRow {
  return { id: null, name, entryId: id, quantity: 1, note: null, initiative: null, level: null };
}

// A new row gets its id when it is saved, so its place among the rows of its entry tells it apart.
export function withHazardKeys(rows: readonly HazardRow[]): { key: string; row: HazardRow }[] {
  const seen = new Map<string, number>();

  return rows.map((row) => {
    const count = seen.get(row.entryId) ?? 0;
    seen.set(row.entryId, count + 1);
    return { key: `${row.entryId}:${count}`, row };
  });
}

// The list may have changed elsewhere since the row was shown, so its position says nothing.
export function hazardIndex(rows: readonly HazardRow[], key: string, id: string | null): number {
  return id === null
    ? withHazardKeys(rows).findIndex((other) => other.key === key)
    : rows.findIndex((row) => row.id === id);
}

export type PartyMember = { level: number };

export function partyLevels(characters: readonly { readonly level: number | null | undefined }[]): PartyMember[] {
  return characters.map(({ level }) => ({ level: level ?? 0 }));
}
