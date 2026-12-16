using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Worlds.Queries.ListMyWorlds;

public sealed class ListMyWorldsQueryHandler(IWorldRepository worlds, ICurrentUser currentUser, IAuthorizationPolicy policy)
    : IQueryHandler<ListMyWorldsQuery, IReadOnlyList<WorldResponse>>
{
    public async ValueTask<IReadOnlyList<WorldResponse>> Handle(
        ListMyWorldsQuery query, CancellationToken cancellationToken)
    {
        var mine = await worlds.ListForMemberAsync(currentUser.Id, cancellationToken);

        return [.. mine.OrderBy(world => world.Name, StringComparer.CurrentCultureIgnoreCase).Select(world => world.ToResponse(policy))];
    }
}
