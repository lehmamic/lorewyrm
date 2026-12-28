import { describe, expect, it } from 'vitest';

import type { PickMember } from '../features/chosen-lists';
import { mergedState } from './merged-state';

const members = [{ key: 'a#one' }, { key: 'a#two' }] as unknown as PickMember[];
const owned = (id: string, origin: string) => ({ id, label: id, origin });
const choices = { 'a#one': { entries: ['axe'] }, 'a#two': { entries: ['bow'] } };

describe('mergedState', () => {
  it('takes the other source of a pick only from the list that holds it', () => {
    const state = mergedState(
      members,
      {
        'a#one': { owned: [owned('axe', 'Kit'), owned('bow', 'The other list')] },
        'a#two': { owned: [owned('axe', 'The other list'), owned('rope', 'Guild')] },
      },
      choices,
    );

    expect(state?.owned).toEqual([owned('axe', 'Kit'), owned('rope', 'Guild')]);
  });

  it('keeps a suggestion only for a single list', () => {
    const states = { 'a#one': { suggestion: { selection: { entries: ['axe'] } } } };

    expect(mergedState(members.slice(0, 1), states, choices)?.suggestion).toEqual(states['a#one'].suggestion);
    expect(mergedState(members, states, choices)?.suggestion).toBeUndefined();
  });
});
