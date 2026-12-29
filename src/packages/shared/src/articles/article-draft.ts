import { type Locale, locales } from '../i18n/locale';
import { isPerson, newNpcDraft, type NpcDraft, npcDraftOf, npcInputOf, npcTextsInputOf } from '../npcs/npc-draft';
import { ArticleCategory } from './article-category';
import type { ArticleData } from './article-data';
import type { ArticleListItem } from './article-list-item';
import {
  type ArticleTexts,
  articleTextsOf,
  emptyTexts,
  languagesWithText,
  type TextShape,
  visibleText,
} from './article-texts';
import { referenceFieldsOf } from './reference-fields';
import { changedTransitions, draftsOf, type SceneTransitionDraft } from './scene-transition-drafts';

export type ArticleDraft = {
  category: string;
  parentId: string | null;
  references: Record<string, string | null>;
  npc: NpcDraft | null;
  transitions: SceneTransitionDraft[];
  texts: ArticleTexts;
  // Languages the article has a text in that this app cannot edit.
  foreignLanguages: readonly string[];
};

export function articleDraftOf(
  article: ArticleData,
  articles: readonly ArticleListItem[],
  reader: Locale,
): ArticleDraft {
  const parentId = article.parentId ?? null;

  return {
    category: article.category,
    parentId: parentId !== null && articles.some((entry) => entry.id === parentId) ? parentId : null,
    references: Object.fromEntries(
      article.references.map((reference) => [reference.field, reference.target.articleId]),
    ),
    npc: article.npc ? npcDraftOf(article.npc) : null,
    transitions: draftsOf(article.transitions),
    texts: articleTextsOf(article, reader),
    foreignLanguages: (article.languages ?? []).filter((language) => !locales.includes(language as Locale)),
  };
}

export function newArticleDraft(category: string, parentId: string | null): ArticleDraft {
  return {
    category,
    parentId,
    references: {},
    npc: newNpcDraft(),
    transitions: [],
    texts: emptyTexts(),
    foreignLanguages: [],
  };
}

export function textShapeOf({ category, npc }: ArticleDraft, isCampaign: boolean): TextShape {
  return { isPerson: isPerson(category), isNpc: isCampaign && isPerson(category) && npc !== null };
}

const isSame = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

function otherTextInputOf(language: Locale, draft: ArticleDraft, saved: ArticleDraft, shape: TextShape) {
  const text = draft.texts[language];
  const former = saved.texts[language];

  return {
    language,
    name: text.name,
    aliases: isSame(text.aliases, former.aliases) ? null : text.aliases,
    summary: text.summary || null,
    content: text.content || null,
    role: shape.isPerson && text.role !== former.role ? text.role : null,
    npc: shape.isNpc && !isSame(text.npc, former.npc) ? npcTextsInputOf(text.npc) : null,
  };
}

// One changed language is written by the fields of the article, more of them or a removed one need all texts.
export function articleInputOf(draft: ArticleDraft, saved: ArticleDraft, selected: Locale, isCampaign: boolean) {
  const shape = textShapeOf(draft, isCampaign);
  const written = languagesWithText(draft.texts, shape);
  const changed = locales.filter(
    (locale) => !isSame(visibleText(draft.texts[locale], shape), visibleText(saved.texts[locale], shape)),
  );
  const single = changed.length === 1 && written.includes(changed[0]!) ? changed[0]! : null;
  const shown = written.includes(selected) ? selected : (written[0] ?? selected);
  const language = single ?? shown;
  const isComplete = single === null && changed.length > 0;
  const text = draft.texts[language];

  return {
    language,
    name: text.name,
    aliases: text.aliases,
    summary: text.summary || null,
    content: text.content || null,
    role: shape.isPerson && text.role !== saved.texts[language].role ? text.role : null,
    otherTexts: isComplete
      ? written.filter((other) => other !== language).map((other) => otherTextInputOf(other, draft, saved, shape))
      : null,
    category: draft.category as never,
    parentId: draft.parentId,
    references: referenceFieldsOf(draft.category)
      .filter((field) => draft.references[field.name])
      .map((field) => ({ field: field.name, targetId: draft.references[field.name]! })),
    transitions:
      draft.category === ArticleCategory.Scene ? changedTransitions(draft.transitions, saved.transitions) : null,
    npc: isCampaign && isPerson(draft.category) && draft.npc ? npcInputOf(draft.npc, text.npc) : null,
  };
}

export type ArticleInput = ReturnType<typeof articleInputOf>;
