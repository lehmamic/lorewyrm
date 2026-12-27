import { describe, expect, it } from 'vitest';

import { groupOf } from './entry-view-groups.ts';

const label = { en: 'Kind' };
const view = {
  groups: [
    { id: 'light-shield', label, tags: ['light', 'shield'] },
    { id: 'weapon', label, anyTags: ['simple', 'martial'] },
    { id: 'martial-ranged', label, tags: ['ranged'], anyTags: ['martial'] },
    { id: 'light', label, tags: ['light'] },
  ],
};

describe('groupOf', () => {
  it.each([
    ['all tags of a group', ['shield', 'light'], 'light-shield'],
    ['only the group whose tags all match', ['light'], 'light'],
    ['one of anyTags', ['simple'], 'weapon'],
    ['the first of several matching groups', ['ranged', 'martial'], 'weapon'],
    ['tags and anyTags only together', ['ranged'], undefined],
    ['nothing for an entry of no group', ['heavy'], undefined],
    ['nothing for an entry without tags', undefined, undefined],
  ])('takes %s', (_, tags, id) => {
    expect(groupOf(view, { tags })?.id).toBe(id);
  });

  it('gives nothing for a view without groups', () => {
    expect(groupOf({}, { tags: ['light'] })).toBeNull();
  });
});
