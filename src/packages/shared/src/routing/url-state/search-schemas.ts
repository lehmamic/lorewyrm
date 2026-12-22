import { pageParameter, textParameter } from './url-parameter';
import type { UrlSchema } from './url-schema';

export type ListSearch = { search: string };
export type PagedSearch = ListSearch & { page: number };

export const listSearchSchema: UrlSchema<ListSearch> = { search: textParameter('q') };
export const pagedSearchSchema: UrlSchema<PagedSearch> = { ...listSearchSchema, page: pageParameter() };
