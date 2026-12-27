using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListAssignedNpcs;
using DmTool.Application.Articles.Queries.ListNpcAppearances;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using HotChocolate.Types.Relay;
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

    [GraphQLDescription("The NPCs of a plot or a scene, with those of the plots above it. Empty for players and for every other article.")]
    public static async Task<IReadOnlyList<AssignedNpcModel>> GetAssignedNpcsAsync(
        [Parent] ArticleModel article, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return
            [
                .. (await mediator.Send(new ListAssignedNpcsQuery(article.Id), cancellationToken)).Select(AssignedNpcModel.From),
            ];
        }
        catch (ResourceNotFoundException)
        {
            return [];
        }
    }

    [GraphQLDescription("Where an NPC appears. Null for everyone but game masters and for everything but an NPC.")]
    public static async Task<NpcAppearancesModel?> GetAppearsInAsync(
        [Parent] ArticleModel article,
        [Service] INodeIdSerializer ids,
        [Service] IMediator mediator,
        CancellationToken cancellationToken)
    {
        if (article.Npc is null)
        {
            return null;
        }

        try
        {
            return NpcAppearancesModel.From(
                await mediator.Send(
                    new ListNpcAppearancesQuery(article.Id, ids.Format("Article", article.Id)), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }
}
