import { describe, expect, it } from 'vitest';

import { measuredState } from './measured-state';

describe('measuredState', () => {
  it('keeps the suggestion and the recommendation', () => {
    const state = {
      suggestion: { selection: { assign: { might: 15 } }, from: 'demo:class:warden' },
      options: { might: { recommended: true } },
    };

    expect(measuredState(state, (text) => text)).toMatchObject(state);
  });
});
