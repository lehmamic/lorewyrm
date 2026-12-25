export const PaperFormat = {
  A4: 'a4' as PaperFormat,
  Letter: 'letter' as PaperFormat,
};
export type PaperFormat = 'a4' | 'letter';

export type PrintSize = { width: number; height: number };

export const printPageSlack = 0.2;

export const printAreas: Record<PaperFormat, PrintSize> = {
  a4: { width: 196, height: 283 },
  letter: { width: 201.9, height: 265.4 },
};
