using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("SceneLink")]
public sealed record SceneLinkModel(
    [property: ID("Article")] ArticleId SourceId,
    [property: ID("Article")] ArticleId TargetId,
    string? Condition)
{
    public static SceneLinkModel From(SceneLinkResponse link) =>
        new(ArticleId.From(link.SourceId), ArticleId.From(link.TargetId), link.Condition);
}
