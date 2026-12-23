using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.RestoreWorldContributor;

public sealed class RestoreWorldContributorCommandHandler(
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<RestoreWorldContributorCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(RestoreWorldContributorCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        world.RestoreContributor(command.UserId, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
