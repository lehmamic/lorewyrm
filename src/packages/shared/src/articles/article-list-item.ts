export type ArticleListItem = {
  id: string;
  parentId: string | null;
  name: string;
  category: string;
  order: number | null;
  status: string;
  summary: string | null;
  isCampaignArticle: boolean;
  isPlayed: boolean | null;
};
