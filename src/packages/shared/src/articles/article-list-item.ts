export type ArticleListItem = {
  id: string;
  parentId: string | null;
  name: string;
  category: string;
  order: number | null;
  status: string;
  summary: string | null;
  // What the other languages call the article, for searches only
  searchTexts: readonly string[];
  isCampaignArticle: boolean;
  isPlayed: boolean | null;
};
