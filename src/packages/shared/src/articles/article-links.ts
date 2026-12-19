export type ArticleLinkTarget = {
  id: string;
  category: string;
  isCampaignArticle: boolean;
};

export type ArticlePathOf = (target: ArticleLinkTarget) => string | null;
