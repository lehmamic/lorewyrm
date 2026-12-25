import type { PrintScale } from '@lorewyrm/design-system';

export type PrintDensity = { spacing: number; text: number; lines: number | null };

export type TextColumns = { width: number; columns?: number; scale: PrintScale };

const smallest = { spacing: 0.4, text: 0.84 };

export const printDensities: readonly [PrintDensity, ...PrintDensity[]] = [
  { spacing: 1, text: 1, lines: null },
  { spacing: 0.7, text: 0.92, lines: null },
  { ...smallest, lines: null },
  { ...smallest, lines: 8 },
  { ...smallest, lines: 6 },
  { ...smallest, lines: 4 },
  { ...smallest, lines: 3 },
  { ...smallest, lines: 2 },
  { ...smallest, lines: 1 },
];

const listMargins = 12;
const columnGap = 10;
const listFontSize = 7.5;
const smallestFontSizeInMm = (6 * 25.4) / 72;
const carefulCharacterWidth = 0.5;

export function charactersPerLine({ width, columns = 1, scale }: TextColumns, textDensity: number): number {
  const columnWidth = (width * scale.x - (listMargins + columnGap * (columns - 1)) * scale.text) / columns;
  const fontSize = Math.max(smallestFontSizeInMm, listFontSize * scale.text * textDensity);
  return Math.max(1, Math.floor(columnWidth / (fontSize * carefulCharacterWidth)));
}

export function longestText({ lines, text }: PrintDensity, columns: TextColumns): number | null {
  return lines === null ? null : lines * charactersPerLine(columns, text);
}

const ellipsis = '…';

export function shortenText(text: string, longest: number): string {
  if (text.length <= longest) {
    return text;
  }
  const cut = text.slice(0, Math.max(0, longest));
  const lastSpace = cut.lastIndexOf(' ');
  const atWord = /\s/.test(text.charAt(cut.length)) || lastSpace <= 0 ? cut : cut.slice(0, lastSpace);
  return `${atWord.replace(/[\s,;:.–-]+$/, '')}${ellipsis}`;
}
