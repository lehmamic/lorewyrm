import { describe, expect, it } from 'vitest';

import { entryRefMarkdown } from '../links/entry-ref';
import { createLinkIndex } from '../links/link-index';
import { articleTarget, npcTarget } from '../test/link-fixtures';
import { sceneNpcs } from './scene-npcs';

const vex = npcTarget('vex', 'Captain Vex');
const marrow = npcTarget('marrow', 'Old Marrow');
const index = createLinkIndex({
  campaignId: 'c1',
  worldId: 'w1',
  targets: [vex, marrow, articleTarget('port', 'Port Lantern')],
  types: { loot: [], statblock: [] },
});

describe('sceneNpcs', () => {
  it('finds linked and named NPCs and the NPCs of the encounters, each of them once', () => {
    const content = `${entryRefMarkdown('He', marrow)} waits in Port Lantern with Captain Vex.`;

    expect(
      sceneNpcs(
        content,
        [
          { id: 'vex', name: 'Captain Vex' },
          { id: 'bram', name: 'Bram' },
        ],
        index,
      ),
    ).toEqual([
      { id: 'marrow', name: 'Old Marrow' },
      { id: 'vex', name: 'Captain Vex' },
      { id: 'bram', name: 'Bram' },
    ]);
  });

  it('works before the link index has loaded', () => {
    expect(sceneNpcs('Captain Vex', [{ id: 'bram', name: 'Bram' }], null)).toEqual([{ id: 'bram', name: 'Bram' }]);
  });
});
