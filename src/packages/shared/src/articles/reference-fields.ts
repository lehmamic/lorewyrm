import { ArticleCategory } from './article-category';

export const ArticleReferenceField = {
  Role: 'role' as ArticleReferenceField,
  Affiliation: 'affiliation' as ArticleReferenceField,
  Residence: 'residence' as ArticleReferenceField,
  LocatedIn: 'locatedIn' as ArticleReferenceField,
  Seat: 'seat' as ArticleReferenceField,
  Religion: 'religion' as ArticleReferenceField,
  Owner: 'owner' as ArticleReferenceField,
};
export type ArticleReferenceField = 'role' | 'affiliation' | 'residence' | 'locatedIn' | 'seat' | 'religion' | 'owner';

export type ReferenceFieldDefinition = {
  name: ArticleReferenceField;
  targets: ArticleCategory[];
};

const locatedIn: ReferenceFieldDefinition = {
  name: ArticleReferenceField.LocatedIn,
  targets: [ArticleCategory.Settlement, ArticleCategory.Geography, ArticleCategory.Country],
};

const seat: ReferenceFieldDefinition = {
  name: ArticleReferenceField.Seat,
  targets: [ArticleCategory.Settlement, ArticleCategory.Building, ArticleCategory.Country],
};

const catalog: Partial<Record<ArticleCategory, ReferenceFieldDefinition[]>> = {
  [ArticleCategory.Person]: [
    { name: ArticleReferenceField.Role, targets: [ArticleCategory.Profession, ArticleCategory.Title] },
    {
      name: ArticleReferenceField.Affiliation,
      targets: [
        ArticleCategory.Organisation,
        ArticleCategory.Military,
        ArticleCategory.Formation,
        ArticleCategory.Religion,
      ],
    },
    {
      name: ArticleReferenceField.Residence,
      targets: [
        ArticleCategory.Settlement,
        ArticleCategory.Building,
        ArticleCategory.Geography,
        ArticleCategory.Country,
      ],
    },
  ],
  [ArticleCategory.Settlement]: [locatedIn],
  [ArticleCategory.Building]: [locatedIn],
  [ArticleCategory.Geography]: [locatedIn],
  [ArticleCategory.Organisation]: [seat],
  [ArticleCategory.Military]: [seat],
  [ArticleCategory.Formation]: [seat],
  [ArticleCategory.Deity]: [{ name: ArticleReferenceField.Religion, targets: [ArticleCategory.Religion] }],
  [ArticleCategory.Item]: [
    { name: ArticleReferenceField.Owner, targets: [ArticleCategory.Person, ArticleCategory.Organisation] },
  ],
};

export function referenceFieldsOf(category: string): ReferenceFieldDefinition[] {
  return catalog[category as ArticleCategory] ?? [];
}
