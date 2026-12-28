import type { ArticleFixture } from './api-fixtures';

export function createArticlePlayedMutations(articles: ArticleFixture[]) {
  const calls: { id: string; isPlayed: boolean }[] = [];

  return {
    calls,
    onMutation: (name: string, variables: Record<string, unknown>) => {
      if (name !== 'useSetArticlePlayedMutation') {
        return undefined;
      }
      const { id, isPlayed } = variables as { id: string; isPlayed: boolean };
      const article = articles.find((candidate) => candidate.id === id)!;
      calls.push({ id, isPlayed });
      article.isPlayed = isPlayed;
      article.playedAt = isPlayed ? '2026-12-05T20:00:00Z' : null;

      return { setArticlePlayed: { __typename: 'Payload', article: { ...article }, errors: null } };
    },
  };
}
