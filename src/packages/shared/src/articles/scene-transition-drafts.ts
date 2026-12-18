import type { ArticleData } from './article-data';

export type SceneTransitionDraft = { key: number; targetId: string | null; condition: string };

export function draftsOf(transitions: ArticleData['transitions']): SceneTransitionDraft[] {
  return transitions.map(({ target, condition }, key) => ({
    key,
    targetId: target.articleId,
    condition: condition ?? '',
  }));
}

export function changedTransitions(
  drafts: readonly SceneTransitionDraft[],
  transitions: ArticleData['transitions'],
): { targetId: string; condition: string | null }[] | null {
  const next = drafts.flatMap(({ targetId, condition }) =>
    targetId === null ? [] : [{ targetId, condition: condition.trim() || null }],
  );
  const isSame =
    next.length === transitions.length &&
    next.every(
      ({ targetId, condition }, index) =>
        transitions[index]!.target.articleId === targetId && (transitions[index]!.condition ?? null) === condition,
    );

  return isSame ? null : next;
}
