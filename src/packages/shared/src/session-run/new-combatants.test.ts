import { describe, expect, it } from 'vitest';

import type { Fighter } from './fight-order';
import { hasNewCombatants } from './new-combatants';

const fighter = (combatantId: string | null, characterId: string | null) => ({ combatantId, characterId }) as Fighter;
const encounter = {
  combatants: [{ id: 'owl', quantity: 2 }],
  party: [
    { characterId: 'mira', takesPart: true },
    { characterId: 'bram', takesPart: false },
    { characterId: 'marrow', takesPart: true },
  ],
};
const npcs = new Set(['marrow']);

describe('hasNewCombatants', () => {
  it('finds more monsters and more characters, but not NPCs and not those who sit out', () => {
    const complete = [fighter('owl', null), fighter('owl', null), fighter(null, 'mira')];

    expect(hasNewCombatants(encounter, complete, npcs)).toBe(false);
    expect(hasNewCombatants(encounter, complete.slice(1), npcs)).toBe(true);
    expect(hasNewCombatants(encounter, complete.slice(0, 2), npcs)).toBe(true);
  });
});
