using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Server.GraphQL.Articles;

[Node]
[ObjectType<ArticleModel>]
internal static partial class ArticleNode
{
    [NodeResolver]
    public static async Task<ArticleModel?> GetArticleAsync(
        ArticleId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return ArticleModel.From(await mediator.Send(new GetArticleQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }
}
