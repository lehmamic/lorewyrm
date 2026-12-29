import { isPerson, newNpcDraft, type NpcDraft, npcDraftOf, npcInputOf } from '../npcs/npc-draft';
import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import type { ArticleListItem } from './article-list-item';
import { referenceFieldsOf } from './reference-fields';
import { changedTransitions, draftsOf, type SceneTransitionDraft } from './scene-transition-drafts';

export type ArticleDraft = {
  name: string;
  aliases: readonly string[];
  category: string;
  summary: string;
  content: string;
  parentId: string | null;
  role: string;
  references: Record<string, string | null>;
  npc: NpcDraft | null;
  transitions: SceneTransitionDraft[];
};

export function articleDraftOf(article: ArticleData, articles: readonly ArticleListItem[]): ArticleDraft {
  const parentId = article.parentId ?? null;

  return {
    name: article.name,
    aliases: article.aliases,
    category: article.category,
    summary: article.summary ?? '',
    content: article.content ?? '',
    parentId: parentId !== null && articles.some((entry) => entry.id === parentId) ? parentId : null,
    role: article.role ?? '',
    references: Object.fromEntries(
      article.references.map((reference) => [reference.field, reference.target.articleId]),
    ),
    npc: article.npc ? npcDraftOf(article.npc) : null,
    transitions: draftsOf(article.transitions),
  };
}

export function newArticleDraft(category: string, parentId: string | null): ArticleDraft {
  return {
    name: '',
    aliases: [],
    category,
    summary: '',
    content: '',
    parentId,
    role: '',
    references: {},
    npc: newNpcDraft(),
    transitions: [],
  };
}

export function articleInputOf(draft: ArticleDraft, saved: ArticleDraft, isCampaign: boolean) {
  return {
    name: draft.name,
    aliases: draft.aliases,
    category: draft.category as never,
    summary: draft.summary || null,
    content: draft.content || null,
    parentId: draft.parentId,
    role: isPerson(draft.category) && draft.role !== saved.role ? draft.role : null,
    references: referenceFieldsOf(draft.category)
      .filter((field) => draft.references[field.name])
      .map((field) => ({ field: field.name, targetId: draft.references[field.name]! })),
    transitions:
      draft.category === ArticleCategory.Scene ? changedTransitions(draft.transitions, saved.transitions) : null,
    npc: isCampaign && isPerson(draft.category) && draft.npc ? npcInputOf(draft.npc) : null,
  };
}

export type ArticleInput = ReturnType<typeof articleInputOf>;
