using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Server.GraphQL.Statblocks;

[ExtendObjectType<Query>]
internal static partial class StatblockQueries
{
    public static Task<StatblockModel?> GetStatblockAsync(
        [ID("Statblock")] StatblockId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        StatblockNode.GetStatblockAsync(id, mediator, cancellationToken);
}
