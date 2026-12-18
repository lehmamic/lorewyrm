import { LinkKind } from '../links/link-kind';
import type { LinkTarget } from '../links/link-target';

export function articleTarget(id: string, name: string, overrides: Partial<LinkTarget> = {}): LinkTarget {
  return {
    kind: LinkKind.Article,
    id,
    name,
    aliases: [],
    category: 'SETTLEMENT',
    isCampaignArticle: false,
    ...overrides,
  };
}

export function npcTarget(id: string, name: string, overrides: Partial<LinkTarget> = {}): LinkTarget {
  return articleTarget(id, name, { category: 'PERSON', isCampaignArticle: true, ...overrides });
}

export function characterTarget(id: string, name: string): LinkTarget {
  return articleTarget(id, name, { kind: LinkKind.Character, category: null });
}

export function statblockTarget(id: string, name: string): LinkTarget {
  return articleTarget(id, name, { kind: LinkKind.Statblock, category: null });
}

export function compendiumTarget(id: string, name: string, type = 'spell'): LinkTarget {
  return articleTarget(id, name, { kind: LinkKind.Compendium, category: type });
}
