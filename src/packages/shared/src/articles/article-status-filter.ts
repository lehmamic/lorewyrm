import { choiceParameter } from '../routing/url-state';
import { ArticleStatus } from './article-status';

export const ArticleStatusFilter = {
  All: 'all' as ArticleStatusFilter,
  NotReady: 'not-ready' as ArticleStatusFilter,
  Draft: 'draft' as ArticleStatusFilter,
  Stub: 'stub' as ArticleStatusFilter,
  Ready: 'ready' as ArticleStatusFilter,
  Published: 'published' as ArticleStatusFilter,
  Outdated: 'outdated' as ArticleStatusFilter,
};
export type ArticleStatusFilter = 'all' | 'not-ready' | 'draft' | 'stub' | 'ready' | 'published' | 'outdated';

export const singleStatusFilters: ReadonlyArray<{ filter: ArticleStatusFilter; status: ArticleStatus }> = [
  { filter: ArticleStatusFilter.Draft, status: ArticleStatus.Draft },
  { filter: ArticleStatusFilter.Stub, status: ArticleStatus.Stub },
  { filter: ArticleStatusFilter.Ready, status: ArticleStatus.Ready },
  { filter: ArticleStatusFilter.Published, status: ArticleStatus.Published },
  { filter: ArticleStatusFilter.Outdated, status: ArticleStatus.Outdated },
];

export function matchesStatusFilter(status: string, filter: ArticleStatusFilter): boolean {
  if (filter === ArticleStatusFilter.All) {
    return true;
  }

  if (filter === ArticleStatusFilter.NotReady) {
    return status === ArticleStatus.Draft || status === ArticleStatus.Stub;
  }

  return singleStatusFilters.some((single) => single.filter === filter && single.status === status);
}

export const statusFilterParameter = choiceParameter(
  'status',
  Object.values(ArticleStatusFilter),
  ArticleStatusFilter.All,
);
