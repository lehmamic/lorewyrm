import { Tone } from '@dm-tool/design-system';

export const ArticleStatus = {
  Draft: 'DRAFT' as ArticleStatus,
  Stub: 'STUB' as ArticleStatus,
  Canon: 'CANON' as ArticleStatus,
  Outdated: 'OUTDATED' as ArticleStatus,
};
export type ArticleStatus = 'DRAFT' | 'STUB' | 'CANON' | 'OUTDATED';

export const articleStatuses: ArticleStatus[] = [
  ArticleStatus.Draft,
  ArticleStatus.Stub,
  ArticleStatus.Canon,
  ArticleStatus.Outdated,
];

export function statusTone(status: string): Tone {
  switch (status) {
    case ArticleStatus.Canon:
      return Tone.Success;
    case ArticleStatus.Stub:
      return Tone.Warning;
    case ArticleStatus.Outdated:
      return Tone.Danger;
    default:
      return Tone.Neutral;
  }
}
