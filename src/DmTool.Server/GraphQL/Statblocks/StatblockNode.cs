using DmTool.Application.Authorization;
using DmTool.Application.Statblocks.Queries.GetStatblock;
using DmTool.Application.Statblocks.Queries.ListStatblockNpcs;
using DmTool.Domain.Statblocks;
using DmTool.Server.GraphQL.Articles;
using Mediator;

namespace DmTool.Server.GraphQL.Statblocks;

[Node]
[ObjectType<StatblockModel>]
internal static partial class StatblockNode
{
    [NodeResolver]
    public static async Task<StatblockModel?> GetStatblockAsync(
        StatblockId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return StatblockModel.From(await mediator.Send(new GetStatblockQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    [GraphQLDescription("The NPCs of the campaign that use the stat block.")]
    public static async Task<IReadOnlyList<ArticleSummaryModel>> GetNpcsAsync(
        [Parent] StatblockModel statblock, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListStatblockNpcsQuery(statblock.Id), cancellationToken)).Select(ArticleSummaryModel.From)];

    public static async Task<StatblockViewModel?> GetViewAsync(
        [Parent] StatblockModel statblock,
        IStatblockViewDataLoader views,
        CancellationToken cancellationToken,
        string locale = "en") =>
        await views.LoadAsync(new StatblockViewKey(statblock.Id, locale), cancellationToken);
}
