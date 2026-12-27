import { type ArticleFixture, assignedNpcFixture, type FixtureApiOptions } from './api-fixtures';

type Appearances = {
  __typename: string;
  articles: { __typename: string; articleId: string; name: string; category: string }[];
  encounters: unknown[];
  assignedArticleIds: string[];
};

export function createArticleNpcMutations(articles: ArticleFixture[]) {
  const calls: { id: string; npcId: string; isAssigned: boolean }[] = [];
  const failures: string[] = [];

  const onMutation: FixtureApiOptions['onMutation'] = (_operation, variables) => {
    const input = variables.input as (typeof calls)[number];
    calls.push(input);
    const [message] = failures;

    if (message) {
      const error = { __typename: 'ValidationError', __isError: 'ValidationError', message };
      return { setArticleNpc: { article: null, errors: [error] } };
    }
    const { id, npcId, isAssigned } = input;
    const holder = articles.find((article) => article.id === id)!;
    const npc = articles.find((article) => article.id === npcId)!;
    const others = holder.assignedNpcs.filter((assigned) => assigned.npcId !== npcId);
    holder.assignedNpcs = isAssigned
      ? [...others, { ...assignedNpcFixture(npcId, npc.name, id, holder.name), role: npc.role }]
      : others;
    const appearsIn = npc.appearsIn as Appearances | null;

    if (appearsIn) {
      const { assignedArticleIds, articles: listed } = appearsIn;
      const summary = { __typename: 'ArticleSummary', articleId: id, name: holder.name, category: holder.category };
      npc.appearsIn = {
        ...appearsIn,
        articles: listed.some(({ articleId }) => articleId === id) ? listed : [...listed, summary],
        assignedArticleIds: isAssigned
          ? [...assignedArticleIds.filter((assigned) => assigned !== id), id]
          : assignedArticleIds.filter((assigned) => assigned !== id),
      };
    }

    return { setArticleNpc: { article: holder, errors: null } };
  };

  return { onMutation, calls, failures };
}
