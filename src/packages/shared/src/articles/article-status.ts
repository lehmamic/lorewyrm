import { Tone } from '@lorewyrm/design-system';

export const ArticleStatus = {
  Draft: 'DRAFT' as ArticleStatus,
  Stub: 'STUB' as ArticleStatus,
  Ready: 'READY' as ArticleStatus,
  Published: 'PUBLISHED' as ArticleStatus,
  Outdated: 'OUTDATED' as ArticleStatus,
};
export type ArticleStatus = 'DRAFT' | 'STUB' | 'READY' | 'PUBLISHED' | 'OUTDATED';

export const articleStatuses: ArticleStatus[] = [
  ArticleStatus.Draft,
  ArticleStatus.Stub,
  ArticleStatus.Ready,
  ArticleStatus.Published,
  ArticleStatus.Outdated,
];

export function statusTone(status: string): Tone {
  switch (status) {
    case ArticleStatus.Ready:
      return Tone.Info;
    case ArticleStatus.Published:
      return Tone.Success;
    case ArticleStatus.Stub:
      return Tone.Warning;
    case ArticleStatus.Outdated:
      return Tone.Danger;
    default:
      return Tone.Neutral;
  }
}
