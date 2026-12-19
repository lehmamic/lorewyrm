export const ArticleCategory = {
  General: 'GENERAL' as ArticleCategory,
  Geography: 'GEOGRAPHY' as ArticleCategory,
  Settlement: 'SETTLEMENT' as ArticleCategory,
  Building: 'BUILDING' as ArticleCategory,
  Country: 'COUNTRY' as ArticleCategory,
  Person: 'PERSON' as ArticleCategory,
  Organisation: 'ORGANISATION' as ArticleCategory,
  Species: 'SPECIES' as ArticleCategory,
  Culture: 'CULTURE' as ArticleCategory,
  Religion: 'RELIGION' as ArticleCategory,
  Deity: 'DEITY' as ArticleCategory,
  Myth: 'MYTH' as ArticleCategory,
  Tradition: 'TRADITION' as ArticleCategory,
  Language: 'LANGUAGE' as ArticleCategory,
  Title: 'TITLE' as ArticleCategory,
  Profession: 'PROFESSION' as ArticleCategory,
  Military: 'MILITARY' as ArticleCategory,
  Formation: 'FORMATION' as ArticleCategory,
  Conflict: 'CONFLICT' as ArticleCategory,
  Item: 'ITEM' as ArticleCategory,
  Material: 'MATERIAL' as ArticleCategory,
  Vehicle: 'VEHICLE' as ArticleCategory,
  Technology: 'TECHNOLOGY' as ArticleCategory,
  Spell: 'SPELL' as ArticleCategory,
  NaturalLaw: 'NATURAL_LAW' as ArticleCategory,
  Condition: 'CONDITION' as ArticleCategory,
  Document: 'DOCUMENT' as ArticleCategory,
  Prose: 'PROSE' as ArticleCategory,
  Plot: 'PLOT' as ArticleCategory,
  SessionReport: 'SESSION_REPORT' as ArticleCategory,
  Scene: 'SCENE' as ArticleCategory,
};
export type ArticleCategory =
  | 'GENERAL'
  | 'GEOGRAPHY'
  | 'SETTLEMENT'
  | 'BUILDING'
  | 'COUNTRY'
  | 'PERSON'
  | 'ORGANISATION'
  | 'SPECIES'
  | 'CULTURE'
  | 'RELIGION'
  | 'DEITY'
  | 'MYTH'
  | 'TRADITION'
  | 'LANGUAGE'
  | 'TITLE'
  | 'PROFESSION'
  | 'MILITARY'
  | 'FORMATION'
  | 'CONFLICT'
  | 'ITEM'
  | 'MATERIAL'
  | 'VEHICLE'
  | 'TECHNOLOGY'
  | 'SPELL'
  | 'NATURAL_LAW'
  | 'CONDITION'
  | 'DOCUMENT'
  | 'PROSE'
  | 'PLOT'
  | 'SESSION_REPORT'
  | 'SCENE';

export const ArticleCategoryGroup = {
  Places: 'places' as ArticleCategoryGroup,
  People: 'people' as ArticleCategoryGroup,
  Beliefs: 'beliefs' as ArticleCategoryGroup,
  Things: 'things' as ArticleCategoryGroup,
  Story: 'story' as ArticleCategoryGroup,
  General: 'general' as ArticleCategoryGroup,
};
export type ArticleCategoryGroup = 'places' | 'people' | 'beliefs' | 'things' | 'story' | 'general';

export const articleCategoryGroups: ReadonlyArray<{ group: ArticleCategoryGroup; categories: ArticleCategory[] }> = [
  {
    group: ArticleCategoryGroup.Story,
    categories: [
      ArticleCategory.Plot,
      ArticleCategory.Scene,
      ArticleCategory.SessionReport,
      ArticleCategory.Prose,
      ArticleCategory.Conflict,
    ],
  },
  {
    group: ArticleCategoryGroup.Places,
    categories: [
      ArticleCategory.Geography,
      ArticleCategory.Country,
      ArticleCategory.Settlement,
      ArticleCategory.Building,
    ],
  },
  {
    group: ArticleCategoryGroup.People,
    categories: [
      ArticleCategory.Person,
      ArticleCategory.Organisation,
      ArticleCategory.Military,
      ArticleCategory.Formation,
      ArticleCategory.Species,
      ArticleCategory.Culture,
      ArticleCategory.Profession,
      ArticleCategory.Title,
    ],
  },
  {
    group: ArticleCategoryGroup.Beliefs,
    categories: [
      ArticleCategory.Religion,
      ArticleCategory.Deity,
      ArticleCategory.Myth,
      ArticleCategory.Tradition,
      ArticleCategory.Language,
    ],
  },
  {
    group: ArticleCategoryGroup.Things,
    categories: [
      ArticleCategory.Item,
      ArticleCategory.Material,
      ArticleCategory.Vehicle,
      ArticleCategory.Technology,
      ArticleCategory.Spell,
      ArticleCategory.NaturalLaw,
      ArticleCategory.Condition,
      ArticleCategory.Document,
    ],
  },
  { group: ArticleCategoryGroup.General, categories: [ArticleCategory.General] },
];

const groupRank = new Map<string, number>(
  articleCategoryGroups.flatMap(({ categories }, rank) => categories.map((category) => [category, rank] as const)),
);

export function categoryRank(category: string): number {
  return groupRank.get(category) ?? articleCategoryGroups.length;
}

export function isCampaignNpc({
  category,
  isCampaignArticle,
}: {
  category: string | null;
  isCampaignArticle: boolean;
}): boolean {
  return isCampaignArticle && category === ArticleCategory.Person;
}

export function isCampaignOnlyCategory(category: string): boolean {
  return category === ArticleCategory.Scene;
}
