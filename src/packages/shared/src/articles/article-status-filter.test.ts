import { describe, expect, it } from 'vitest';

import { ArticleStatusFilter, matchesStatusFilter } from './article-status-filter';

const statuses = ['DRAFT', 'STUB', 'READY', 'PUBLISHED', 'OUTDATED', 'ARCHIVED'];

describe('matchesStatusFilter', () => {
  it.each([
    [ArticleStatusFilter.All, statuses],
    [ArticleStatusFilter.NotReady, ['DRAFT', 'STUB']],
    [ArticleStatusFilter.Draft, ['DRAFT']],
    [ArticleStatusFilter.Stub, ['STUB']],
    [ArticleStatusFilter.Ready, ['READY']],
    [ArticleStatusFilter.Published, ['PUBLISHED']],
    [ArticleStatusFilter.Outdated, ['OUTDATED']],
  ])('keeps with %s the statuses %s', (filter, expected) => {
    expect(statuses.filter((status) => matchesStatusFilter(status, filter))).toEqual(expected);
  });
});
