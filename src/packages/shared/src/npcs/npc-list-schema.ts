import { type ArticleStatusFilter, statusFilterParameter } from '../articles/article-status-filter';
import {
  choiceParameter,
  type ListSearch,
  listSearchSchema,
  optionalParameter,
  type UrlSchema,
} from '../routing/url-state';

export const NpcGrouping = {
  None: 'none' as NpcGrouping,
  Parent: 'parent' as NpcGrouping,
};
export type NpcGrouping = 'none' | 'parent';

export type NpcListState = ListSearch & { parent: string | null; grouping: NpcGrouping; status: ArticleStatusFilter };

export const npcListSchema: UrlSchema<NpcListState> = {
  ...listSearchSchema,
  parent: optionalParameter('parent'),
  status: statusFilterParameter,
  grouping: choiceParameter('group', Object.values(NpcGrouping), NpcGrouping.None),
};
