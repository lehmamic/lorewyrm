import { articleCategories, type ArticleCategory } from './import-api.ts';

const renamed: Record<string, ArticleCategory> = {
  generic: 'GENERAL',
  character: 'PERSON',
  naturallaw: 'NATURAL_LAW',
  report: 'SESSION_REPORT',
  log: 'SESSION_REPORT',
};

export function toArticleCategory(value: string): ArticleCategory | null {
  const name = value.toUpperCase().replaceAll('-', '_');
  return (
    (Object.hasOwn(renamed, value) ? renamed[value] : articleCategories.find((category) => category === name)) ?? null
  );
}
