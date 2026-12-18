using DmTool.Application.Authorization;
using DmTool.Application.Statblocks.Queries.GetStatblock;
using DmTool.Domain.Statblocks;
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

    public static async Task<StatblockViewModel?> GetViewAsync(
        [Parent] StatblockModel statblock,
        IStatblockViewDataLoader views,
        CancellationToken cancellationToken,
        string locale = "en") =>
        await views.LoadAsync(new StatblockViewKey(statblock.Id, locale), cancellationToken);
}
