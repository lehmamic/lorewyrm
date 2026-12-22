import { describe, expect, it } from 'vitest';

import { currentEntry, maximumHistory, nextEntry, previousEntry, type ToolHistory, visitEntry } from './tool-history';

const visit = (...entries: (string | null)[]) =>
  entries.reduce<ToolHistory | undefined>((history, entry) => visitEntry(history, entry), undefined);

describe('tool history', () => {
  it('starts with nothing chosen', () => {
    expect(currentEntry(undefined)).toBeNull();
    expect(visit('a')).toEqual({ entries: [null, 'a'], index: 1 });
  });

  it('knows the entry before and after the current one', () => {
    const back = visit('a', 'b', 'a');

    expect(currentEntry(back)).toBe('a');
    expect(previousEntry(back)).toBeNull();
    expect(nextEntry(back)).toBe('b');
  });

  it('does not repeat the current entry', () => {
    expect(visit('a', 'a')).toEqual(visit('a'));
  });

  it('forgets what came after when another entry opens', () => {
    expect(visit('a', 'b', 'a', 'c')).toEqual({ entries: [null, 'a', 'c'], index: 2 });
  });

  it('keeps only the newest entries', () => {
    const history = visit(...Array.from({ length: maximumHistory + 10 }, (_, index) => `entry-${index}`));

    expect(history?.entries).toHaveLength(maximumHistory);
    expect(currentEntry(history)).toBe(`entry-${maximumHistory + 9}`);
  });
});
