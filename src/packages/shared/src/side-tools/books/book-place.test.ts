import { describe, expect, it } from 'vitest';

import { bookPlaceKey, parseBookPlaceKey } from './book-place';

describe('the key of a place in a book', () => {
  it('survives the way through the URL', () => {
    const place = { bookId: 'dnd-2024:sample-book', position: { chapterId: 'magic', sectionId: 'casting' } };

    expect(parseBookPlaceKey(bookPlaceKey(place))).toEqual(place);
  });

  it('carries a heading', () => {
    const position = { chapterId: 'magic', sectionId: 'casting', heading: 'über-die-höhle' };
    const place = { bookId: 'dnd-2024:sample-book', position };

    expect(parseBookPlaceKey(bookPlaceKey(place))).toEqual(place);
  });

  it.each(['', 'dnd-2024:sample-book', 'book/magic', 'book//casting', 'book/magic/casting/more'])(
    'does not accept %j',
    (key) => expect(parseBookPlaceKey(key)).toBeNull(),
  );
});
