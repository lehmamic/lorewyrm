using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Invitations;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Worlds.Commands.InviteToWorld;

public sealed class InviteToWorldCommandHandler(
    IWorldRepository worlds,
    Invitees invitees,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<InviteToWorldCommand, WorldResponse>
{
    public async ValueTask<WorldResponse> Handle(InviteToWorldCommand command, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(command.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.ManageMembers);

        var invitee = await invitees.ResolveAsync(
            command.Invitee, [world.Members.Owner, .. world.Members.Contributors], cancellationToken);
        world.Invite(invitee, currentUser.Id, clock.GetCurrentInstant());
        await worlds.UpdateAsync(world, cancellationToken);

        return world.ToResponse(policy);
    }
}
