import { optionalParameter, readUrlState, type UrlSchema, urlSearchOf } from '../routing/url-state';

export type NewEntryStart = {
  parentId: string | null;
  category: string | null;
  date: string | null;
  sceneId: string | null;
  sessionId: string | null;
};

// The lists beside a form filter by `parent`, `scene` and `session` already
export const newEntrySchema: UrlSchema<NewEntryStart> = {
  parentId: optionalParameter('forParent'),
  category: optionalParameter('category'),
  date: optionalParameter('date'),
  sceneId: optionalParameter('forScene'),
  sessionId: optionalParameter('forSession'),
};

export const withoutDate = 'none';

export function newEntryPath(listPath: string, start: Partial<NewEntryStart> = {}, listSearch = ''): string {
  const search = [urlSearchOf(newEntrySchema, start), listSearch].filter(Boolean).join('&');

  return search ? `${listPath}/new?${search}` : `${listPath}/new`;
}

export function newEntryKey(search: string): string {
  return urlSearchOf(newEntrySchema, readUrlState(newEntrySchema, new URLSearchParams(search)));
}
