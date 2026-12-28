import { type CoverColor, coverColors } from '@lorewyrm/design-system';

export function bookCoverColor(bookId: string): CoverColor {
  const hash = [...bookId].reduce((sum, character) => (sum * 31 + character.codePointAt(0)!) >>> 0, 0);

  return coverColors[hash % coverColors.length]!;
}
