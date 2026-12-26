export type EntryFact = { label: string; value: string };

export const isSameFact = (left: string, right: string) => left.startsWith(right) || right.startsWith(left);
