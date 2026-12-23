using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.RemoveWorldContributor;

public sealed class RemoveWorldContributorCommandHandler(
    IWorldRepository worlds,
    IUserRepository users,
    IAuthorizationPolicy policy,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<RemoveWorldContributorCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(RemoveWorldContributorCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        var removed = await users.FindByIdsAsync([command.UserId], cancellationToken);
        world.RemoveContributor(command.UserId, removed.SingleOrDefault()?.Email, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
