import { describe, expect, it } from 'vitest';

import { entryRefMarkdown } from '../links/entry-ref';
import { createLinkIndex } from '../links/link-index';
import { articleTarget, npcTarget } from '../test/link-fixtures';
import { sceneNpcs, type SceneNpcSources } from './scene-npcs';

const vex = npcTarget('vex', 'Captain Vex');
const marrow = npcTarget('marrow', 'Old Marrow');
const index = createLinkIndex({
  campaignId: 'c1',
  worldId: 'w1',
  targets: [vex, marrow, articleTarget('port', 'Port Lantern')],
  types: { loot: [], statblock: [] },
  locale: 'en',
});

const sources = (overrides: Partial<SceneNpcSources>): SceneNpcSources => ({
  sceneId: 'gate',
  assigned: [],
  added: [],
  content: '',
  language: null,
  combatants: [],
  index,
  companionIds: new Set(),
  ...overrides,
});
const assigned = (npcId: string, name: string, sourceId = 'gate', sourceName = 'The gate') => ({
  npcId,
  name,
  sourceId,
  sourceName,
});
const added = (npcId: string, name: string, sceneId = 'gate') => ({ sceneId, npcId, name });

describe('sceneNpcs', () => {
  it('finds linked and named NPCs and the NPCs of the encounters, each of them once', () => {
    const content = `${entryRefMarkdown('He', marrow)} waits in Port Lantern with Captain Vex.`;

    expect(
      sceneNpcs(
        sources({
          content,
          combatants: [
            { id: 'vex', name: 'Captain Vex' },
            { id: 'bram', name: 'Bram' },
          ],
        }),
      ),
    ).toEqual([
      { id: 'marrow', name: 'Old Marrow', kind: 'mention', plotName: null },
      { id: 'vex', name: 'Captain Vex', kind: 'mention', plotName: null },
      { id: 'bram', name: 'Bram', kind: 'mention', plotName: null },
    ]);
  });

  it('takes the strongest source of an NPC: scene, then plot, then this session, then text or encounter', () => {
    const npcs = sceneNpcs(
      sources({
        assigned: [assigned('cook', 'Bram', 'heist', 'The heist'), assigned('vex', 'Captain Vex')],
        added: [added('vex', 'Captain Vex'), added('cook', 'Bram'), added('marrow', 'Old Marrow')],
        content: 'Captain Vex and Old Marrow wait.',
        combatants: [{ id: 'rat', name: 'Rat King' }],
      }),
    );

    expect(npcs).toEqual([
      { id: 'cook', name: 'Bram', kind: 'plot', plotName: 'The heist' },
      { id: 'vex', name: 'Captain Vex', kind: 'scene', plotName: null },
      { id: 'marrow', name: 'Old Marrow', kind: 'session', plotName: null },
      { id: 'rat', name: 'Rat King', kind: 'mention', plotName: null },
    ]);
  });

  it('leaves out an NPC that accompanies the group, whatever names it', () => {
    const npcs = sceneNpcs(
      sources({
        assigned: [assigned('vex', 'Captain Vex')],
        content: 'Captain Vex waits for Old Marrow.',
        companionIds: new Set(['vex']),
      }),
    );

    expect(npcs.map(({ id }) => id)).toEqual(['marrow']);
  });

  it('leaves out who was added to another scene for this session', () => {
    expect(sceneNpcs(sources({ added: [added('vex', 'Captain Vex', 'vault')] }))).toEqual([]);
  });

  it('works before the link index has loaded', () => {
    expect(
      sceneNpcs(sources({ content: 'Captain Vex', combatants: [{ id: 'bram', name: 'Bram' }], index: null })),
    ).toEqual([{ id: 'bram', name: 'Bram', kind: 'mention', plotName: null }]);
  });
});
