import { isLocale, type Locale, locales } from '../i18n/locale';
import { emptyNpcTexts, npcTextsOf, type NpcTextValues } from '../npcs/npc-draft';
import { npcSecretFields, npcTextFields } from '../npcs/npc-text-field';
import type { ArticleData } from './article-data';

export type ArticleTextDraft = {
  name: string;
  aliases: readonly string[];
  summary: string;
  content: string;
  role: string;
  npc: NpcTextValues;
};

export type ArticleTexts = Record<Locale, ArticleTextDraft>;

// Which of the fields of a text the form shows for the article.
export type TextShape = { isPerson: boolean; isNpc: boolean };

export function emptyText(): ArticleTextDraft {
  return { name: '', aliases: [], summary: '', content: '', role: '', npc: emptyNpcTexts() };
}

export function emptyTexts(): ArticleTexts {
  return Object.fromEntries(locales.map((locale) => [locale, emptyText()])) as ArticleTexts;
}

export function visibleText(text: ArticleTextDraft, { isPerson, isNpc }: TextShape): ArticleTextDraft {
  return { ...text, role: isPerson ? text.role : '', npc: isNpc ? text.npc : emptyNpcTexts() };
}

export function hasText(text: ArticleTextDraft, shape: TextShape): boolean {
  const { name, aliases, summary, content, role, npc } = visibleText(text, shape);
  const values = [name, summary, content, role, ...[...npcTextFields, ...npcSecretFields].map((field) => npc[field])];

  return aliases.length > 0 || values.some((value) => value.trim() !== '');
}

export function languagesWithText(texts: ArticleTexts, shape: TextShape): Locale[] {
  return locales.filter((locale) => hasText(texts[locale], shape));
}

// The language of a text that has content but no name, else the selected one when there is no name at all.
export function languageWithoutName(texts: ArticleTexts, shape: TextShape, selected: Locale): Locale | null {
  const written = languagesWithText(texts, shape);

  if (written.length === 0) {
    return selected;
  }
  const inOrder = [selected, ...locales.filter((locale) => locale !== selected)];

  return inOrder.find((locale) => written.includes(locale) && !texts[locale].name.trim()) ?? null;
}

type LoadedText = {
  name: string;
  aliases: readonly string[];
  summary?: string | null;
  content?: string | null;
  role?: string | null;
  npc?: Parameters<typeof npcTextsOf>[0];
};

function textDraftOf(text: LoadedText): ArticleTextDraft {
  return {
    name: text.name,
    aliases: text.aliases,
    summary: text.summary ?? '',
    content: text.content ?? '',
    role: text.role ?? '',
    npc: npcTextsOf(text.npc),
  };
}

// Without the texts, as an older cached article, the shown text is all there is to edit.
export function articleTextsOf(article: ArticleData, reader: Locale): ArticleTexts {
  const texts = emptyTexts();
  const loaded = article.texts?.length ? article.texts : [{ ...article, language: article.language ?? reader }];

  for (const text of loaded) {
    if (isLocale(text.language)) {
      texts[text.language] = textDraftOf(text);
    }
  }
  return texts;
}
