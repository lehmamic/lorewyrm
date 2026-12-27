export type EntryFact = { label: string; value: string; isVerbatim?: boolean; isTermList?: boolean };

export const isSameFact = (left: string, right: string) => left.startsWith(right) || right.startsWith(left);
