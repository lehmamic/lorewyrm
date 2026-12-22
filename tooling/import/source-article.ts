import type { ArticleCategory, ImportedArticleStatus, NpcDetails } from './import-api.ts';
import type { SourceNpc } from './npc-source.ts';

export type SourceReference = { field: string; targetKey: string | null; targetId?: string };

export type SourceTransition = { targetKey: string; condition: string | null };

export type SourceArticle = {
  key: string;
  parentKey: string | null;
  name: string;
  aliases?: string[];
  category: ArticleCategory;
  status?: ImportedArticleStatus;
  summary?: string | null;
  content: string | null;
  role?: string;
  references: SourceReference[];
  transitions?: SourceTransition[];
  order: number | null;
  path: string;
  npc?: SourceNpc;
  npcDetails?: NpcDetails;
};

export const worldContentPath = 'src/content/world/';
export const campaignsPath = 'campaigns/';

export function normalizeText(text: string | null | undefined): string | null {
  return text?.replace(/\r\n?/g, '\n').trim() || null;
}
