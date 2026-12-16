using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Worlds.Queries.GetWorld;

public sealed class GetWorldQueryHandler(IWorldRepository worlds, IAuthorizationPolicy policy)
    : IQueryHandler<GetWorldQuery, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(GetWorldQuery query, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(query.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.View);

        return world.ToResponse(policy);
    }
}
