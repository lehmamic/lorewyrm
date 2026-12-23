using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Worlds.Queries.ListMyWorlds;

[AllowWithoutResourceAuthorization("Lists only the worlds the caller is a member of.")]
public sealed class ListMyWorldsQueryHandler(IWorldRepository worlds, WorldResponses responses, ICurrentUser currentUser)
    : IQueryHandler<ListMyWorldsQuery, IReadOnlyList<WorldResponse>>
{
    public async ValueTask<IReadOnlyList<WorldResponse>> Handle(
        ListMyWorldsQuery query, CancellationToken cancellationToken)
    {
        var mine = await worlds.ListForMemberAsync(currentUser.Id, cancellationToken);

        return await responses.CreateAsync(mine, cancellationToken);
    }
}
