using DmTool.Application.Worlds.Queries.ListMyWorlds;
using Mediator;

namespace DmTool.Server.GraphQL.Worlds;

[ExtendObjectType<Query>]
internal static partial class WorldQueries
{
    public static async Task<IReadOnlyList<WorldModel>> GetMyWorldsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMyWorldsQuery(), cancellationToken)).Select(WorldModel.From)];

    public static Task<WorldModel?> GetWorldAsync(
        [ID("World")] DmTool.Domain.Worlds.WorldId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        WorldNode.GetWorldAsync(id, mediator, cancellationToken);
}
