export type ArticleLinkTarget = {
  id: string;
  isCampaignArticle: boolean;
};

export type ArticlePathOf = (target: ArticleLinkTarget) => string | null;
