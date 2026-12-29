import { LinkKind } from '../links/link-kind';
import type { LinkTarget, LinkText } from '../links/link-target';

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

export function withForms(target: LinkTarget, forms: Pick<LinkText, 'wordForms' | 'listForms'>): LinkTarget {
  return { ...target, texts: [{ language: 'en', name: target.name, ...forms }] };
}

export function translated(target: LinkTarget, language: string, others: Record<string, string>): LinkTarget {
  const names = Object.entries({ [language]: target.name, ...others });

  return { ...target, texts: names.map(([language, name]) => ({ language, name })) };
}
