export type EntryFact = {
  label: string;
  value: string;
  isVerbatim?: boolean;
  isTermList?: boolean;
  // The language of the value, when it is not the one of the text of the entry
  language?: string;
};

export const isSameFact = (left: string, right: string) => left.startsWith(right) || right.startsWith(left);
