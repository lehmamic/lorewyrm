using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("SceneTransition")]
public sealed record SceneTransitionModel(ArticleSummaryModel Target, string? Condition)
{
    public static SceneTransitionModel From(SceneTransitionResponse transition) =>
        new(ArticleSummaryModel.From(transition.Target), transition.Condition);
}
