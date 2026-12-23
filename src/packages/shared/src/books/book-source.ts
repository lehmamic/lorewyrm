export function bookSourceOf(bookId: string): string {
  return bookId.slice(bookId.indexOf(':') + 1);
}
