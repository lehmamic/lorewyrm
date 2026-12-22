import type { ArticleData } from './article-data';

export type SceneTransitionDraft = { key: number; targetId: string | null; condition: string };

export function draftsOf(transitions: ArticleData['transitions']): SceneTransitionDraft[] {
  return transitions.map(({ target, condition }, key) => ({
    key,
    targetId: target.articleId,
    condition: condition ?? '',
  }));
}

type SavedTransition = { targetId: string; condition: string | null };

const savedTransitionsOf = (drafts: readonly SceneTransitionDraft[]): SavedTransition[] =>
  drafts.flatMap(({ targetId, condition }) =>
    targetId === null ? [] : [{ targetId, condition: condition.trim() || null }],
  );

export function changedTransitions(
  drafts: readonly SceneTransitionDraft[],
  saved: readonly SceneTransitionDraft[],
): SavedTransition[] | null {
  const next = savedTransitionsOf(drafts);

  return JSON.stringify(next) === JSON.stringify(savedTransitionsOf(saved)) ? null : next;
}
