import { describe, expect, it } from 'vitest';

import { articleTarget, characterTarget, compendiumTarget, npcTarget, statblockTarget } from '../test/link-fixtures';
import { canFollow, canLink, LinkScopeKind } from './can-link';

const world = articleTarget('world', 'Port Lantern');
const others = [npcTarget('n', 'A'), characterTarget('c', 'B'), statblockTarget('s', 'C'), compendiumTarget('e', 'D')];

describe('canLink', () => {
  it('links a campaign text to everything', () => {
    for (const target of [world, ...others]) {
      expect(canLink(target, { scope: LinkScopeKind.Campaign, self: null })).toBe(true);
    }
  });

  it('links a world text only to world articles', () => {
    expect(canLink(world, { scope: LinkScopeKind.World, self: null })).toBe(true);
    for (const target of others) {
      expect(canLink(target, { scope: LinkScopeKind.World, self: null })).toBe(false);
    }
  });

  it('links nothing without a scope and never to the entry itself', () => {
    expect(canLink(world, { scope: LinkScopeKind.None, self: null })).toBe(false);
    expect(canLink(world, { scope: LinkScopeKind.World, self: { kind: 'article', id: 'world' } })).toBe(false);
    expect(canLink(world, { scope: LinkScopeKind.World, self: { kind: 'statblock', id: 'world' } })).toBe(true);
  });

  it('links a text of the compendium scope to entries only', () => {
    const rules = { scope: LinkScopeKind.Compendium, self: null };

    for (const target of [world, ...others]) {
      expect(canLink(target, rules)).toBe(target.kind === 'compendium');
    }
  });

  it('follows a written reference of every kind in the compendium scope', () => {
    expect(canFollow(world, { scope: LinkScopeKind.Compendium, self: null })).toBe(true);
    expect(canFollow(world, { scope: LinkScopeKind.None, self: null })).toBe(false);
  });
});
