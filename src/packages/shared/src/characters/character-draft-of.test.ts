import { describe, expect, it } from 'vitest';

import { characterDraftOf } from './character-draft-of';

const state = JSON.stringify({ systemId: 'reed-ferry', values: {}, choices: {}, entries: [] });

describe('characterDraftOf', () => {
  it('passes additions to the rules with their entry and role only', () => {
    const additions = [
      { entryId: 'reed-ferry:tongue:heron-call', role: 'speaker', note: 'Learned', isFromGameMaster: true },
      { entryId: 'reed-ferry:keepsake:tin-whistle', role: null },
    ];

    expect(characterDraftOf(state, undefined, additions).additions).toEqual([
      { id: 'reed-ferry:tongue:heron-call', as: 'speaker' },
      { id: 'reed-ferry:keepsake:tin-whistle' },
    ]);
  });

  it('leaves a character without additions and play as it was stored', () => {
    expect(characterDraftOf(state, undefined, [])).toEqual(JSON.parse(state));
  });
});
