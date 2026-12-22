export type ToolHistory = { readonly entries: readonly (string | null)[]; readonly index: number };

export const maximumHistory = 50;

const start: ToolHistory = { entries: [null], index: 0 };

export function visitEntry(history: ToolHistory | undefined, entry: string | null): ToolHistory {
  const { entries, index } = history ?? start;

  if (entries[index] === entry) {
    return { entries, index };
  }
  if (index > 0 && entries[index - 1] === entry) {
    return { entries, index: index - 1 };
  }
  if (index + 1 < entries.length && entries[index + 1] === entry) {
    return { entries, index: index + 1 };
  }

  const next = [...entries.slice(0, index + 1), entry].slice(-maximumHistory);

  return { entries: next, index: next.length - 1 };
}

export function currentEntry(history: ToolHistory | undefined): string | null {
  return history?.entries[history.index] ?? null;
}

export function previousEntry(history: ToolHistory | undefined): string | null {
  return history?.entries[history.index - 1] ?? null;
}

export function nextEntry(history: ToolHistory | undefined): string | null {
  return history?.entries[history.index + 1] ?? null;
}
