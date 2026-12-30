import type { BookPosition } from '../../books/book-position';

export type BookPlace = { bookId: string; position: BookPosition };

export function bookPlaceKey({ bookId, position: { chapterId, sectionId, heading } }: BookPlace): string {
  return `${bookId}/${chapterId}/${sectionId}${heading ? `#${heading}` : ''}`;
}

export function parseBookPlaceKey(key: string): BookPlace | null {
  const [path = '', heading] = key.split('#');
  const [bookId, chapterId, sectionId, ...rest] = path.split('/');

  return bookId && chapterId && sectionId && rest.length === 0
    ? { bookId, position: { chapterId, sectionId, ...(heading && { heading }) } }
    : null;
}
