using DmTool.Application.Articles;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcParent")]
public sealed record NpcParentModel([property: ID("Article")] ArticleId ArticleId, string Name)
{
    public static NpcParentModel From(NpcParentResponse parent) => new(ArticleId.From(parent.Id), parent.Name);
}
