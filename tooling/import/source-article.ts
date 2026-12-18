import type { ArticleCategory, ArticleStatus } from './import-api.ts';

export type SourceReference = { field: string; targetKey: string | null };

export type SourceArticle = {
  key: string;
  parentKey: string | null;
  name: string;
  category: ArticleCategory;
  status?: ArticleStatus;
  summary?: string | null;
  content: string | null;
  references: SourceReference[];
  order: number | null;
  path: string;
};

export const worldContentPath = 'src/content/world/';
export const campaignsPath = 'campaigns/';

export function normalizeText(text: string | null | undefined): string | null {
  return text?.replace(/\r\n?/g, '\n').trim() || null;
}
