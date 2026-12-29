import { describe, expect, it } from 'vitest';

import { appStandIn } from './app-stand-in.ts';

describe('appStandIn', () => {
  it('opens what a search found and shows it from then on', () => {
    const answer = appStandIn({ kind: 'campaign', title: 'Glut über Thalmere' });
    const { hits } = answer({ kind: 'search', text: 'Brenna', commandId: 'character.open' }) as {
      hits: { commandId: string; parameters: Record<string, string> }[];
    };

    expect(hits).toMatchObject([{ commandId: 'character.open', parameters: { characterId: 'Brenna' } }]);
    answer({ kind: 'run', commandId: hits[0]!.commandId, parameters: hits[0]!.parameters });
    expect(answer({ kind: 'view' })).toEqual({ kind: 'character', title: 'Brenna' });
  });
});
