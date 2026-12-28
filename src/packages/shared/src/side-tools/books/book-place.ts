import type { BookPosition } from '../../books/book-position';

export type BookPlace = { bookId: string; position: BookPosition };

export function bookPlaceKey({ bookId, position }: BookPlace): string {
  return `${bookId}/${position.chapterId}/${position.sectionId}`;
}

export function parseBookPlaceKey(key: string): BookPlace | null {
  const [bookId, chapterId, sectionId, ...rest] = key.split('/');

  return bookId && chapterId && sectionId && rest.length === 0 ? { bookId, position: { chapterId, sectionId } } : null;
}
