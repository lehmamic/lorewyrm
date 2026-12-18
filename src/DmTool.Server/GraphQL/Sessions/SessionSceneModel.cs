using DmTool.Application.Sessions;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionScene")]
public sealed record SessionSceneModel([property: ID("Article")] ArticleId ArticleId, string Name)
{
    public static SessionSceneModel From(SessionReferenceResponse scene) =>
        new(Domain.Articles.ArticleId.From(scene.Id), scene.Name);
}
