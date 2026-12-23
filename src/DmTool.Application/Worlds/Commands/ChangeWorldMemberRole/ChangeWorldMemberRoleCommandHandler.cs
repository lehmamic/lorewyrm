using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.ChangeWorldMemberRole;

public sealed class ChangeWorldMemberRoleCommandHandler(
    IWorldRepository worlds,
    IUserRepository users,
    IAuthorizationPolicy policy,
    WorldResponses responses,
    IClock clock)
    : ICommandHandler<ChangeWorldMemberRoleCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(ChangeWorldMemberRoleCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        var changed = await users.FindByIdsAsync([command.UserId], cancellationToken);
        world.ChangeMemberRole(command.UserId, command.Role, changed.SingleOrDefault()?.Email, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return await responses.CreateAsync(world, cancellationToken);
    }
}
