using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.RemoveWorldContributor;

public sealed class RemoveWorldContributorCommandHandler(IWorldRepository worlds, IAuthorizationPolicy policy, IClock clock)
    : ICommandHandler<RemoveWorldContributorCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(RemoveWorldContributorCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        world.RemoveContributor(command.UserId, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return world.ToResponse(policy);
    }
}
