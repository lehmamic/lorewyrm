using DmTool.Application.Authorization;
using DmTool.Application.Statblocks.Queries.GetStatblock;
using DmTool.Server.GraphQL.Statblocks;
using Mediator;

namespace DmTool.Server.GraphQL.Articles;

[ExtendObjectType<NpcStatblockModel>]
internal static partial class NpcStatblockExtensions
{
    [GraphQLDescription("The own stat block, or null when it was deleted.")]
    public static async Task<StatblockModel?> GetStatblockAsync(
        [Parent] NpcStatblockModel npcStatblock, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        if (npcStatblock.StatblockId is not { } id)
        {
            return null;
        }

        try
        {
            return StatblockModel.From(await mediator.Send(new GetStatblockQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }
}
